import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import multer from 'multer'
import { uploadDirectory } from '../config/upload-directory.js'
import { authenticate, authorizeRoles } from '../middleware/auth.js'
import { Application, Internship, Job, User } from '../models/index.js'
import { serializeUser } from '../services/profile-completion.js'

fs.mkdirSync(uploadDirectory, { recursive: true })

const storage = multer.diskStorage({
  destination: (_request, _file, callback) => callback(null, uploadDirectory),
  filename: (_request, file, callback) => {
    const extension =
      file.mimetype === 'application/pdf'
        ? '.pdf'
        : file.mimetype === 'image/jpeg'
          ? '.jpg'
          : file.mimetype === 'image/png'
            ? '.png'
            : '.webp'
    callback(null, `${randomUUID()}${extension}`)
  },
})

const router = Router()
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_request, file, callback) => {
    if (file.fieldname === 'resume') {
      return callback(null, file.mimetype === 'application/pdf')
    }
    return callback(null, ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype))
  },
})

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

router.get(
  '/uploads/:filename',
  authenticate,
  authorizeRoles('Student', 'Educator', 'Recruiter', 'Admin', 'SuperAdmin'),
  async (request, response, next) => {
    const filenameParam = request.params.filename
    const filename = Array.isArray(filenameParam) ? (filenameParam[0] ?? '') : filenameParam
    if (!/^[a-zA-Z0-9._-]+\.pdf$/i.test(filename)) {
      response.sendStatus(404)
      return
    }

    const filePath = path.resolve(uploadDirectory, filename)
    if (path.dirname(filePath) !== uploadDirectory) {
      response.sendStatus(404)
      return
    }

    const fileUrl = `/uploads/${filename}`
    const isOwner = await User.exists({
      _id: request.auth!.userId,
      resumeUrl: fileUrl,
    })
    const canReviewApplications = ['Recruiter', 'Admin', 'SuperAdmin'].includes(
      request.auth!.role,
    )
    const host = request.get('host')
    const application =
      !isOwner && canReviewApplications
        ? await Application.findOne({
            $or: [
              { resumeUrl: fileUrl },
              ...(host
                ? [
                    {
                      resumeUrl: new RegExp(
                        `^https?:\\/\\/${escapeRegex(host)}(?:\\/api\\/v1)?\\/uploads/${escapeRegex(filename)}$`,
                      ),
                    },
                  ]
                : []),
            ],
          })
            .select('targetType target')
            .lean()
        : null
    let canAccessApplicationResume = Boolean(application)
    if (application && request.auth!.role === 'Recruiter') {
      const ownedListing =
        application.targetType === 'internship'
          ? await Internship.exists({
                _id: application.target,
                createdBy: request.auth!.userId,
            })
          : await Job.exists({
                _id: application.target,
                createdBy: request.auth!.userId,
            })
      canAccessApplicationResume = Boolean(ownedListing)
    }

    if (!isOwner && !canAccessApplicationResume) {
      response.sendStatus(404)
      return
    }

    try {
      await fs.promises.access(filePath)
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'ENOENT'
      ) {
        response.sendStatus(404)
        return
      }
      next(error)
      return
    }

    response.setHeader('Cache-Control', 'private, no-store')
    response.setHeader('X-Content-Type-Options', 'nosniff')
    response.download(filePath, filename, (error) => {
      if (error) next(error)
    })
  },
)

router.post(
  '/uploads',
  authenticate,
  authorizeRoles('Student', 'Educator', 'Recruiter', 'Admin', 'SuperAdmin'),
  upload.fields([
    { name: 'resume', maxCount: 1 },
    { name: 'image', maxCount: 1 },
  ]),
  async (request, response) => {
    const files = request.files as
      { resume?: Express.Multer.File[]; image?: Express.Multer.File[] } | undefined
    const uploadedFiles = [...(files?.resume ?? []), ...(files?.image ?? [])]
    const file = uploadedFiles[0]
    if (!file) {
      response
        .status(400)
        .json({ success: false, data: null, message: 'A valid file is required.' })
      return
    }
    if (uploadedFiles.length !== 1) {
      await Promise.all(uploadedFiles.map((uploadedFile) => fs.promises.unlink(uploadedFile.path)))
      response.status(400).json({
        success: false,
        data: null,
        message: 'Upload one file at a time.',
      })
      return
    }
    const header = await fs.promises.readFile(file.path)
    const isPdf = header.subarray(0, 5).toString('ascii') === '%PDF-'
    const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff
    const isPng =
      header.length >= 8 &&
      header.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    const isWebp =
      header.subarray(0, 4).toString('ascii') === 'RIFF' &&
      header.subarray(8, 12).toString('ascii') === 'WEBP'
    const validSignature = files?.resume?.[0]
      ? isPdf
      : file.mimetype === 'image/jpeg'
        ? isJpeg
        : file.mimetype === 'image/png'
          ? isPng
          : isWebp
    if (!validSignature) {
      await fs.promises.unlink(file.path)
      response.status(400).json({
        success: false,
        data: null,
        message: 'The uploaded file content does not match the selected file type.',
      })
      return
    }
    const url = `/uploads/${file.filename}`
    let uploadedUser: ReturnType<typeof serializeUser> | undefined
    if (files?.resume?.[0]) {
      await User.findByIdAndUpdate(request.auth!.userId, { $set: { resumeUrl: url } })
    } else {
      const updatedUser = await User.findByIdAndUpdate(
        request.auth!.userId,
        { $set: { avatar: url } },
        { new: true, runValidators: true },
      )
      if (!updatedUser) {
        await fs.promises.unlink(file.path)
        response.status(404).json({
          success: false,
          data: null,
          message: 'Your account was not found. Sign in again and retry the upload.',
        })
        return
      }
      uploadedUser = serializeUser(updatedUser)
    }
    response.status(201).json({
      success: true,
      data: {
        url,
        filename: file.filename,
        mimetype: file.mimetype,
        size: file.size,
        ...(uploadedUser ? { user: uploadedUser } : {}),
      },
      message: 'File uploaded.',
    })
  },
)

export default router
