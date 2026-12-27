import fs from 'node:fs'
import path from 'node:path'
import { uploadDirectory } from './upload-directory.js'

export const privateFileDirectory = path.join(uploadDirectory, 'private')
export const offerLetterDirectory = path.join(privateFileDirectory, 'offer-letters')
export const internshipTaskDirectory = path.join(privateFileDirectory, 'internship-tasks')
export const internshipSubmissionDirectory = path.join(privateFileDirectory, 'internship-submissions')

fs.mkdirSync(offerLetterDirectory, { recursive: true })
fs.mkdirSync(internshipTaskDirectory, { recursive: true })
fs.mkdirSync(internshipSubmissionDirectory, { recursive: true })
