import type { Course, Listing, TechEvent } from '../../services/publicApi'
import type { ProgramCardProps } from './ProgramCard'

function formatEventDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Date to be announced'
    : new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(date)
}

function instructorName(course: Course) {
  return typeof course.instructor === 'string' ? course.instructor : course.instructor.name
}

export function adaptCourseCard(course: Course): ProgramCardProps {
  return {
    kind: 'course',
    title: course.title,
    href: `/courses/${course._id}`,
    ctaLabel: 'View course',
    subtitle: `By ${instructorName(course)}`,
    tags: [course.category, `${course.level} level`].filter(Boolean),
    meta: [
      course.rating.toFixed(1),
      `${course.studentsCount.toLocaleString('en-IN')} learners`,
    ],
    price: course.price === 0 ? 'Free' : `₹${course.price.toLocaleString('en-IN')}`,
    image: course.thumbnail,
    imageAlt: course.thumbnail ? `${course.title} course` : '',
  }
}

export function adaptCourseSummaryCard(course: {
  _id: string
  title: string
  category: string
  thumbnail?: string
}): ProgramCardProps {
  return {
    kind: 'course',
    title: course.title,
    href: `/courses/${course._id}`,
    ctaLabel: 'View course',
    tags: [course.category],
    image: course.thumbnail,
    imageAlt: course.thumbnail ? `${course.title} course` : '',
  }
}

export function adaptInternshipCard(
  item: Listing,
  appliedStatus?: string,
): ProgramCardProps {
  return {
    kind: 'internship',
    title: item.title,
    href: `/internships/${item._id}`,
    ctaLabel: 'Apply Now',
    subtitle: item.company,
    description: item.description,
    tags: [item.duration, item.mode, item.category].filter((value): value is string => Boolean(value)),
    meta: [item.location, item.openings ? `${item.openings} openings` : undefined].filter(
      (value): value is string => Boolean(value),
    ),
    price: item.stipend ?? 'Unpaid',
    status: appliedStatus ? `Already applied · ${appliedStatus}` : 'Active',
  }
}

export function adaptJobCard(item: Listing): ProgramCardProps {
  return {
    kind: 'job',
    title: item.title,
    href: `/jobs/${item._id}`,
    ctaLabel: 'Apply Now',
    subtitle: item.company,
    tags: [item.type ?? 'Full Time', item.department].filter(
      (value): value is string => Boolean(value),
    ),
    meta: [item.location, item.mode].filter((value): value is string => Boolean(value)),
    price: item.salary,
  }
}

export function adaptWorkshopCard(item: TechEvent): ProgramCardProps {
  return {
    kind: 'workshop',
    title: item.title,
    href: `/events/${item._id}`,
    ctaLabel: 'Register Now',
    description: item.description,
    tags: [item.type],
    meta: [formatEventDate(item.date), item.time, item.mode],
  }
}
