export const navigationGroups = [
  {
    label: 'Public website',
    options: [
      { key: 'publicHome', label: 'Home' },
      { key: 'publicAbout', label: 'About' },
      { key: 'publicInternships', label: 'Internships' },
      { key: 'publicJobs', label: 'Jobs' },
      { key: 'publicCourses', label: 'Courses' },
      { key: 'publicEvents', label: 'Events & workshops' },
      { key: 'publicEducator', label: 'Become an educator' },
      { key: 'publicServices', label: 'Services' },
      { key: 'publicContact', label: 'Contact' },
    ],
  },
  {
    label: 'Admin portal',
    options: [
      { key: 'adminDashboard', label: 'Dashboard' },
      { key: 'adminEducatorRequests', label: 'Educator requests' },
      { key: 'adminUsers', label: 'Users & RBAC' },
      { key: 'adminInternships', label: 'Internships' },
      { key: 'adminCourses', label: 'Courses' },
      { key: 'adminEvents', label: 'Events' },
      { key: 'adminJobs', label: 'Jobs' },
      { key: 'adminQuizzes', label: 'Quizzes' },
      { key: 'adminTests', label: 'Tests' },
      { key: 'adminCertificates', label: 'Certificates' },
      { key: 'adminReports', label: 'Reports' },
      { key: 'adminApplications', label: 'Applications' },
      { key: 'adminInternshipTasks', label: 'Internship tasks' },
      { key: 'adminInternshipSubmissions', label: 'Task submissions' },
      { key: 'adminInternshipEvaluations', label: 'Intern evaluations' },
      { key: 'adminNotificationDeliveries', label: 'Email delivery' },
    ],
  },
  {
    label: 'Student portal',
    options: [
      { key: 'studentDashboard', label: 'Dashboard' },
      { key: 'studentInternships', label: 'My internships' },
      { key: 'studentOfferLetters', label: 'Offer letters' },
      { key: 'studentTasks', label: 'Internship tasks' },
      { key: 'studentEvaluations', label: 'Evaluations & rankings' },
      { key: 'studentCourses', label: 'My courses' },
      { key: 'studentEvents', label: 'Events' },
      { key: 'studentQuizzes', label: 'Quizzes' },
      { key: 'studentTests', label: 'Tests' },
      { key: 'studentApplications', label: 'Applications' },
      { key: 'studentCertificates', label: 'Certificates' },
      { key: 'studentProfile', label: 'Profile' },
    ],
  },
  {
    label: 'Educator portal',
    options: [
      { key: 'educatorDashboard', label: 'Dashboard' },
      { key: 'educatorCourses', label: 'My courses' },
      { key: 'educatorWorkshops', label: 'Workshops' },
      { key: 'educatorQuizzes', label: 'Quizzes' },
      { key: 'educatorStudents', label: 'Students' },
      { key: 'educatorEarnings', label: 'Earnings' },
    ],
  },
] as const

export type NavigationKey = (typeof navigationGroups)[number]['options'][number]['key']

export type NavigationSettings = Record<NavigationKey, boolean>
