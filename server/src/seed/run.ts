import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import type { AssessmentQuestion } from '../models/assessment.model.js'
import type { UserDocument } from '../models/user.model.js'
import {
  Application,
  AssessmentTest,
  Attempt,
  Certificate,
  Course,
  EducatorRequest,
  Enrollment,
  EventRegistration,
  Internship,
  Job,
  Notification,
  Quiz,
  RolePermission,
  ServiceInquiry,
  SystemSetting,
  TechEvent,
  User,
} from '../models/index.js'
import type { UserRole } from '../types/auth.js'
import { connectDatabase } from '../config/database.js'
import { env } from '../config/env.js'
import { assertSeedAllowed } from './seed-safety.js'

const resourceNames = [
  'users',
  'roles',
  'internships',
  'jobs',
  'applications',
  'courses',
  'enrollments',
  'events',
  'registrations',
  'tests',
  'quizzes',
  'attempts',
  'certificates',
  'contact',
  'inquiries',
  'educatorRequests',
  'notifications',
  'reports',
  'settings',
]

const assessmentQuestions: AssessmentQuestion[] = [
  {
    text: 'Which of the following best describes React?',
    options: [
      'A JavaScript library for building user interfaces',
      'A database engine',
      'A CSS preprocessor',
      'A web server',
    ],
    correctIndex: 0,
    explanation:
      'React is a JavaScript library for composing user interfaces from reusable components.',
  },
  {
    text: 'Which React hook stores state in a function component?',
    options: ['useState', 'useRoute', 'useStyle', 'useClass'],
    correctIndex: 0,
    explanation: 'useState adds local state to a function component.',
  },
  {
    text: 'What is the purpose of a React key in a rendered list?',
    options: [
      'Help React identify list items between renders',
      'Encrypt the item',
      'Add CSS styles',
      'Send the item to a server',
    ],
    correctIndex: 0,
    explanation: 'Keys let React track which list items have changed, moved, or been removed.',
  },
  {
    text: 'Which syntax is used to embed JavaScript expressions in JSX?',
    options: ['Curly braces', 'Square brackets', 'Angle quotes', 'Backticks only'],
    correctIndex: 0,
    explanation: 'JSX uses curly braces to evaluate JavaScript expressions.',
  },
  {
    text: 'What does a controlled input read its value from?',
    options: ['React state', 'The browser URL', 'A CSS variable', 'A database index'],
    correctIndex: 0,
    explanation: 'A controlled input receives its value and change handler from React state.',
  },
  {
    text: 'Which hook is designed for synchronizing with external systems?',
    options: ['useEffect', 'useMemo', 'useId', 'useReducer'],
    correctIndex: 0,
    explanation: 'useEffect runs synchronization logic after a component commits.',
  },
  {
    text: 'What should a React component return?',
    options: ['A React node', 'A SQL query', 'A CSS file', 'An HTTP status code'],
    correctIndex: 0,
    explanation: 'A component returns the React node that describes its UI.',
  },
  {
    text: 'When should a state update be used instead of direct mutation?',
    options: [
      'Whenever component state changes',
      'Only during server rendering',
      'Only in CSS',
      'Never',
    ],
    correctIndex: 0,
    explanation: 'State should be updated through its setter so React can schedule a render.',
  },
  {
    text: 'What does React.Fragment help avoid?',
    options: [
      'An unnecessary wrapper element',
      'Network requests',
      'State updates',
      'Type checking',
    ],
    correctIndex: 0,
    explanation: 'A fragment groups adjacent elements without adding a DOM wrapper.',
  },
  {
    text: 'Which event prop handles a button click in JSX?',
    options: ['onClick', 'onPressHTML', 'clickEvent', 'onButton'],
    correctIndex: 0,
    explanation: 'React uses the onClick event prop for click handling.',
  },
  {
    text: 'What does lifting state up mean?',
    options: [
      'Moving shared state to a common parent',
      'Moving state into CSS',
      'Deleting component state',
      'Saving state to local storage only',
    ],
    correctIndex: 0,
    explanation: 'A common parent can coordinate state shared by multiple child components.',
  },
  {
    text: 'What is a prop?',
    options: [
      'An input passed from a parent component',
      'A database table',
      'A CSS selector',
      'A browser extension',
    ],
    correctIndex: 0,
    explanation: 'Props pass data and callbacks from a parent to a child component.',
  },
  {
    text: 'Which hook returns a stable identifier suitable for accessibility attributes?',
    options: ['useId', 'useFetch', 'useRender', 'useCss'],
    correctIndex: 0,
    explanation: 'useId generates an identifier intended for accessibility relationships.',
  },
  {
    text: 'What is the usual result of changing a component state value?',
    options: [
      'React renders the component again',
      'The browser restarts',
      'The package is rebuilt',
      'The URL is erased',
    ],
    correctIndex: 0,
    explanation: 'A state update schedules a render so the UI can reflect the new value.',
  },
  {
    text: 'How can a component render different content conditionally?',
    options: [
      'Use a JavaScript condition in its render logic',
      'Use a database trigger',
      'Change the HTML doctype',
      'Rename the component',
    ],
    correctIndex: 0,
    explanation: 'Conditional expressions or statements can select which React nodes to render.',
  },
  {
    text: 'What does useMemo primarily help avoid?',
    options: [
      'Recomputing a value when dependencies are unchanged',
      'Updating the browser',
      'Creating component props',
      'Loading CSS',
    ],
    correctIndex: 0,
    explanation:
      'useMemo caches a calculation result between renders while dependencies remain equal.',
  },
  {
    text: 'What does React StrictMode help identify during development?',
    options: [
      'Potentially unsafe or impure patterns',
      'Slow database indexes',
      'Broken DNS records',
      'Missing image files only',
    ],
    correctIndex: 0,
    explanation: 'StrictMode adds development checks that help surface common React mistakes.',
  },
  {
    text: 'What is the recommended way to update an array in React state?',
    options: [
      'Create a new array with the change',
      'Mutate the existing array silently',
      'Change the DOM directly',
      'Store JSX in a CSS file',
    ],
    correctIndex: 0,
    explanation: 'Immutable updates give React a new reference to compare and render.',
  },
  {
    text: 'Which value can be used as a list key when it is stable and unique?',
    options: [
      'A record identifier',
      'The current array index in every case',
      'A random number on each render',
      'The current time',
    ],
    correctIndex: 0,
    explanation: 'A stable unique record identifier gives React consistent identity for each item.',
  },
  {
    text: 'What does a custom React hook allow a team to reuse?',
    options: [
      'Stateful component logic',
      'HTML documents only',
      'Database credentials',
      'CSS media queries only',
    ],
    correctIndex: 0,
    explanation: 'Custom hooks package reusable stateful logic for function components.',
  },
]

const javaQuestions: AssessmentQuestion[] = [
  ['Which keyword declares a class in Java?', ['class', 'object', 'define', 'struct'], 0],
  [
    'Which method is the common Java application entry point?',
    ['main', 'startApp', 'runProgram', 'initJava'],
    0,
  ],
  ['Which type stores a whole number?', ['int', 'boolean', 'char', 'String'], 0],
  ['Which keyword creates a subclass?', ['extends', 'inherits', 'using', 'instanceof'], 0],
  ['Which collection prevents duplicate elements?', ['Set', 'List', 'Queue', 'ArrayList'], 0],
  ['Which keyword creates an object instance?', ['new', 'make', 'alloc', 'create'], 0],
  [
    'Which access modifier limits a member to its class?',
    ['private', 'public', 'protected', 'static'],
    0,
  ],
  ['Which type represents a true or false value?', ['boolean', 'byte', 'char', 'double'], 0],
  [
    'Which keyword marks a value that cannot be reassigned?',
    ['final', 'fixed', 'const', 'static'],
    0,
  ],
  ['Which interface is the root of Java class hierarchy?', ['Object', 'Class', 'Main', 'Root'], 0],
  [
    'Which block runs after try/catch whether an exception occurs or not?',
    ['finally', 'finish', 'last', 'complete'],
    0,
  ],
  ['Which keyword handles an exception explicitly?', ['catch', 'throwing', 'except', 'error'], 0],
  ['Which operator compares primitive values for equality?', ['==', '=>', '===', 'equals'], 0],
  ['Which method compares String contents?', ['equals', 'same', 'compareTo only', 'is'], 0],
  [
    'What does JVM stand for?',
    [
      'Java Virtual Machine',
      'Java Verified Module',
      'Joint Variable Method',
      'Java Version Manager',
    ],
    0,
  ],
  [
    'Which keyword declares an interface implementation?',
    ['implements', 'extends', 'inherits', 'uses'],
    0,
  ],
  [
    'Which collection preserves insertion order and allows duplicates?',
    ['List', 'Set', 'Map', 'TreeSet'],
    0,
  ],
  [
    'What is a constructor used for?',
    ['Initializing a new object', 'Destroying a class', 'Importing packages', 'Handling HTTP'],
    0,
  ],
  ['Which keyword refers to the current object?', ['this', 'self', 'current', 'that'], 0],
  ['Which symbol introduces a lambda body in Java?', ['->', '=>', ':=', '::='], 0],
].map(([text, options, correctIndex]) => ({
  text: String(text),
  options: options as string[],
  correctIndex: Number(correctIndex),
  explanation: 'This is part of the Java language and standard collection fundamentals.',
}))

async function seedRolePermissions() {
  const permissionsFor = (role: UserRole) =>
    resourceNames.map((resource) => {
      const all = role === 'SuperAdmin'
      const admin = role === 'Admin' && !['roles', 'settings'].includes(resource)
      const educator =
        role === 'Educator' && ['courses', 'events', 'quizzes', 'enrollments'].includes(resource)
      const educatorCanDelete =
        role === 'Educator' && ['courses', 'events', 'quizzes'].includes(resource)
      const recruiter =
        role === 'Recruiter' && ['internships', 'jobs'].includes(resource)
      const student =
        role === 'Student' &&
        [
          'internships',
          'jobs',
          'courses',
          'events',
          'quizzes',
          'attempts',
          'certificates',
          'applications',
        ].includes(resource)
      return {
        resource,
        create:
          all ||
          admin ||
          educator ||
          recruiter ||
          (student &&
            ['attempts', 'applications', 'enrollments', 'registrations'].includes(resource)),
        read: all || admin || educator || recruiter || student,
        update:
          all ||
          admin ||
          educator ||
          recruiter ||
          (student &&
            ['attempts', 'applications', 'enrollments', 'registrations'].includes(resource)),
        delete: all || admin || educatorCanDelete || recruiter,
      }
    })

  for (const role of ['SuperAdmin', 'Admin', 'Educator', 'Recruiter', 'Student'] satisfies UserRole[]) {
    await RolePermission.updateOne(
      { role },
      { $set: { role, permissions: permissionsFor(role) } },
      { upsert: true, runValidators: true },
    )
  }
}

async function seedUsers() {
  const accounts = [
    {
      name: 'Super Admin',
      email: 'admin@techsprout.in',
      role: 'SuperAdmin' as const,
      password: 'Admin@123',
    },
    {
      name: 'Platform Admin',
      email: 'manager@techsprout.in',
      role: 'Admin' as const,
      password: 'Admin@123',
    },
    {
      name: 'Dr. Sharma',
      email: 'educator@techsprout.in',
      role: 'Educator' as const,
      password: 'Educator@123',
    },
    {
      name: 'Anshul Kumar',
      email: 'student@techsprout.in',
      role: 'Student' as const,
      password: 'Student@123',
    },
    {
      name: 'Priya Sharma',
      email: 'priya@techsprout.in',
      role: 'Student' as const,
      password: 'Student@123',
    },
    {
      name: 'Rohit Verma',
      email: 'rohit@techsprout.in',
      role: 'Educator' as const,
      password: 'Educator@123',
    },
  ]

  const hashByPassword = new Map<string, string>()
  for (const account of accounts) {
    if (!hashByPassword.has(account.password)) {
      hashByPassword.set(account.password, await bcrypt.hash(account.password, 12))
    }
  }
  const users = new Map<string, UserDocument>()

  for (const account of accounts) {
    const user = await User.findOneAndUpdate(
      { email: account.email },
      {
        $set: {
          name: account.name,
          passwordHash: hashByPassword.get(account.password),
          role: account.role,
          status: 'Active',
        },
      },
      { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true },
    )
    if (!user) {
      throw new Error(`Could not create demo account ${account.email}.`)
    }
    users.set(account.email, user)
  }

  const demoPasswordHash = await bcrypt.hash('DemoUser@123', 12)
  for (let index = 1; index <= 50; index += 1) {
    const serial = String(index).padStart(2, '0')
    await User.updateOne(
      { email: `learner${serial}@techsprout.in` },
      {
        $setOnInsert: {
          name: `Learner ${serial}`,
          email: `learner${serial}@techsprout.in`,
          passwordHash: demoPasswordHash,
          role: 'Student',
          status: 'Active',
          skills: index % 2 === 0 ? ['JavaScript', 'React'] : ['Python', 'Data Analysis'],
        },
      },
      { upsert: true },
    )
  }

  const superAdmin = users.get('admin@techsprout.in')
  const educator = users.get('educator@techsprout.in')
  const student = users.get('student@techsprout.in')
  const priya = users.get('priya@techsprout.in')
  const rohit = users.get('rohit@techsprout.in')
  if (!superAdmin || !educator || !student || !priya || !rohit) {
    throw new Error('Required demo accounts could not be created.')
  }
  return { superAdmin, educator, student, priya, rohit }
}

async function seedPlatformData(users: Awaited<ReturnType<typeof seedUsers>>) {
  const { superAdmin, educator, student, priya, rohit } = users
  const internships = await Promise.all([
    Internship.findOneAndUpdate(
      { title: 'Frontend Developer Intern', company: 'TechSprout Labs' },
      {
        $set: {
          description:
            'Build accessible, responsive product experiences with a mentor-led engineering team.',
          skills: ['React', 'TypeScript', 'CSS'],
          duration: '2 Months',
          mode: 'Remote',
          stipend: '₹10,000 / month',
          category: 'Frontend',
          openings: 8,
          deadline: new Date('2026-12-30T23:59:00+05:30'),
          status: 'Active',
          createdBy: superAdmin._id,
        },
      },
      { returnDocument: 'after', upsert: true },
    ),
    Internship.findOneAndUpdate(
      { title: 'Backend Developer Intern', company: 'Northstar Digital' },
      {
        $set: {
          description:
            'Create dependable APIs and data services for real customer-facing products.',
          skills: ['Node.js', 'Express', 'MongoDB'],
          duration: '3 Months',
          mode: 'Hybrid',
          stipend: '₹12,000 / month',
          category: 'Backend',
          openings: 5,
          deadline: new Date('2027-01-15T23:59:00+05:30'),
          status: 'Active',
          createdBy: superAdmin._id,
        },
      },
      { returnDocument: 'after', upsert: true },
    ),
    Internship.findOneAndUpdate(
      { title: 'Data Science Intern', company: 'InsightWorks' },
      {
        $set: {
          description:
            'Explore real datasets, build clear analyses, and present evidence-based findings.',
          skills: ['Python', 'Pandas', 'SQL'],
          duration: '2 Months',
          mode: 'Remote',
          stipend: '₹8,000 / month',
          category: 'Data Science',
          openings: 4,
          deadline: new Date('2027-01-10T23:59:00+05:30'),
          status: 'Active',
          createdBy: superAdmin._id,
        },
      },
      { returnDocument: 'after', upsert: true },
    ),
  ])

  const jobs = await Promise.all([
    Job.findOneAndUpdate(
      { title: 'Software Developer', company: 'Google' },
      {
        $set: {
          location: 'Bengaluru, India',
          mode: 'Hybrid',
          type: 'Full Time',
          salary: '₹8-12 LPA',
          department: 'Engineering',
          description: 'Join a product team building reliable, user-centered software.',
          requirements: ['JavaScript or Java', 'Data structures', 'Collaborative problem solving'],
          status: 'Active',
        },
      },
      { returnDocument: 'after', upsert: true },
    ),
    Job.findOneAndUpdate(
      { title: 'Frontend Developer', company: 'Microsoft' },
      {
        $set: {
          location: 'Hyderabad, India',
          mode: 'On-site',
          type: 'Full Time',
          salary: '₹10-16 LPA',
          department: 'Product Engineering',
          description: 'Deliver accessible web interfaces for products used around the world.',
          requirements: ['React', 'TypeScript', 'Web accessibility'],
          status: 'Active',
        },
      },
      { returnDocument: 'after', upsert: true },
    ),
  ])

  const courses = await Promise.all([
    Course.findOneAndUpdate(
      { title: 'React JS Bootcamp', instructor: educator._id },
      {
        $set: {
          description:
            'Build responsive React applications using components, hooks, and modern TypeScript.',
          category: 'Programming',
          level: 'Expert',
          price: 0,
          rating: 4.8,
          studentsCount: 12000,
          modules: [
            {
              title: 'React Foundations',
              lessons: [
                { title: 'Components and JSX', videoUrl: '', duration: '18 min' },
                { title: 'Props and composition', videoUrl: '', duration: '22 min' },
              ],
            },
            {
              title: 'State and effects',
              lessons: [
                { title: 'State with useState', videoUrl: '', duration: '24 min' },
                { title: 'Synchronizing with useEffect', videoUrl: '', duration: '27 min' },
              ],
            },
          ],
          status: 'Active',
        },
      },
      { returnDocument: 'after', upsert: true },
    ),
    Course.findOneAndUpdate(
      { title: 'Python for Beginners', instructor: rohit._id },
      {
        $set: {
          description: 'Learn Python fundamentals and apply them in practical beginner projects.',
          category: 'Programming',
          level: 'Beginner',
          price: 0,
          rating: 4.7,
          studentsCount: 6800,
          modules: [
            {
              title: 'Python Basics',
              lessons: [{ title: 'Values and variables', videoUrl: '', duration: '16 min' }],
            },
            {
              title: 'Control flow',
              lessons: [{ title: 'Conditions and loops', videoUrl: '', duration: '20 min' }],
            },
          ],
          status: 'Active',
        },
      },
      { returnDocument: 'after', upsert: true },
    ),
  ])

  const events = await Promise.all([
    TechEvent.findOneAndUpdate(
      { title: 'AI in Web Development' },
      {
        $set: {
          type: 'Live Workshop',
          description:
            'Explore practical ways to add AI-assisted features to modern web applications.',
          date: new Date('2026-12-15T13:30:00+05:30'),
          time: '7:00 PM',
          mode: 'Online',
          link: 'https://example.com/events/ai-web-development',
          capacity: 250,
          status: 'Open',
          createdBy: superAdmin._id,
        },
      },
      { returnDocument: 'after', upsert: true },
    ),
    TechEvent.findOneAndUpdate(
      { title: 'Tech Hackathon 2026' },
      {
        $set: {
          type: 'Hackathon',
          description: 'Build. Innovate. Win. Collaborate on a useful technology project.',
          date: new Date('2026-12-20T09:00:00+05:30'),
          time: '9:00 AM',
          mode: 'Hybrid',
          venue: 'TechSprout Innovation Hub',
          link: 'https://example.com/events/hackathon-2026',
          capacity: 500,
          status: 'Open',
          createdBy: superAdmin._id,
        },
      },
      { returnDocument: 'after', upsert: true },
    ),
    TechEvent.findOneAndUpdate(
      { title: 'Web Dev Workshop' },
      {
        $set: {
          type: 'Live Workshop',
          description: 'A hands-on session on building clean, responsive web interfaces.',
          date: new Date('2027-01-10T14:00:00+05:30'),
          time: '2:00 PM',
          mode: 'Online',
          capacity: 180,
          status: 'Upcoming',
          createdBy: educator._id,
        },
      },
      { returnDocument: 'after', upsert: true },
    ),
  ])

  const frontendTest = await AssessmentTest.findOneAndUpdate(
    { name: 'Frontend Development Assessment' },
    {
      $set: {
        questions: assessmentQuestions,
        duration: 60,
        scheduledAt: new Date('2026-12-15T10:00:00+05:30'),
        passingScore: 60,
        status: 'Upcoming',
      },
    },
    { returnDocument: 'after', upsert: true },
  )

  await AssessmentTest.findOneAndUpdate(
    { name: 'DS Test' },
    {
      $set: {
        questions: assessmentQuestions.slice(0, 10),
        duration: 60,
        scheduledAt: new Date('2026-12-16T10:00:00+05:30'),
        passingScore: 60,
        status: 'Upcoming',
      },
    },
    { upsert: true },
  )

  const javaQuiz = await Quiz.findOneAndUpdate(
    { name: 'Java Basics' },
    {
      $set: {
        questions: javaQuestions,
        status: 'Published',
        timeLimit: 30,
      },
    },
    { returnDocument: 'after', upsert: true },
  )
  if (!javaQuiz) {
    throw new Error('Java Basics quiz could not be seeded.')
  }
  await Quiz.findOneAndUpdate(
    { name: 'React Quiz' },
    {
      $set: {
        course: courses[0]._id,
        createdBy: educator._id,
        questions: assessmentQuestions.slice(0, 15),
        status: 'Draft',
        timeLimit: 25,
      },
    },
    { upsert: true },
  )

  await Promise.all([
    Application.updateOne(
      { user: student._id, targetType: 'internship', target: internships[0]._id },
      { $set: { status: 'Under Review', appliedAt: new Date('2026-11-25T10:00:00+05:30') } },
      { upsert: true },
    ),
    Application.updateOne(
      { user: student._id, targetType: 'job', target: jobs[0]._id },
      { $set: { status: 'Shortlisted', appliedAt: new Date('2026-11-28T10:00:00+05:30') } },
      { upsert: true },
    ),
    Application.updateOne(
      { user: priya._id, targetType: 'internship', target: internships[1]._id },
      { $set: { status: 'Applied', appliedAt: new Date('2026-11-30T10:00:00+05:30') } },
      { upsert: true },
    ),
    Enrollment.updateOne(
      { user: student._id, course: courses[0]._id },
      {
        $set: {
          progress: 50,
          completedLessons: ['0-0', '0-1'],
          enrolledAt: new Date('2026-11-01T10:00:00+05:30'),
        },
      },
      { upsert: true },
    ),
    Enrollment.updateOne(
      { user: student._id, course: courses[1]._id },
      {
        $set: {
          progress: 50,
          completedLessons: ['0-0'],
          enrolledAt: new Date('2026-11-20T10:00:00+05:30'),
        },
      },
      { upsert: true },
    ),
    EventRegistration.updateOne(
      { user: student._id, event: events[1]._id },
      { $set: { status: 'Registered', registeredAt: new Date('2026-11-29T10:00:00+05:30') } },
      { upsert: true },
    ),
    EventRegistration.updateOne(
      { user: student._id, event: events[0]._id },
      { $set: { status: 'Registered', registeredAt: new Date('2026-11-29T10:05:00+05:30') } },
      { upsert: true },
    ),
    Certificate.updateOne(
      { certificateId: 'TS-2026-000123' },
      {
        $set: {
          user: student._id,
          type: 'Course',
          referenceId: courses[0]._id,
          issuedAt: new Date('2026-11-15T10:00:00+05:30'),
          template: 'course-completion',
        },
      },
      { upsert: true },
    ),
    SystemSetting.updateOne(
      { key: 'allowRegistrations' },
      { $set: { value: true } },
      { upsert: true },
    ),
    SystemSetting.updateOne(
      { key: 'studentPortalEnabled' },
      { $set: { value: true } },
      { upsert: true },
    ),
    SystemSetting.updateOne(
      { key: 'educatorPortalEnabled' },
      { $set: { value: true } },
      { upsert: true },
    ),
    SystemSetting.updateOne(
      { key: 'recruiterPortalEnabled' },
      { $set: { value: true } },
      { upsert: true },
    ),
    SystemSetting.updateOne({ key: 'jobsModule' }, { $set: { value: true } }, { upsert: true }),
    SystemSetting.updateOne({ key: 'eventsModule' }, { $set: { value: true } }, { upsert: true }),
    SystemSetting.updateOne({ key: 'notifications' }, { $set: { value: true } }, { upsert: true }),
    SystemSetting.updateOne(
      { key: 'siteName' },
      { $set: { value: 'TechSprout' } },
      { upsert: true },
    ),
    SystemSetting.updateOne(
      { key: 'contactEmail' },
      { $set: { value: 'hello@techsprout.in' } },
      { upsert: true },
    ),
    Notification.updateOne(
      { user: student._id, title: 'Application shortlisted' },
      { $set: { body: 'Your Software Developer application has been shortlisted.', read: false } },
      { upsert: true },
    ),
    EducatorRequest.updateOne(
      { email: 'priya@techsprout.in' },
      {
        $set: {
          user: priya._id,
          name: 'Priya Sharma',
          expertise: 'Frontend Development',
          message: 'I would like to teach practical React and accessibility workshops.',
          status: 'Pending',
        },
      },
      { upsert: true },
    ),
    ServiceInquiry.updateOne(
      { email: 'demo@techsprout.in', service: 'Web Development' },
      {
        $set: {
          name: 'Demo Company',
          details: 'Seeded example inquiry for the service workflow.',
          budget: '₹1-2 Lakh',
        },
      },
      { upsert: true },
    ),
  ])

  await Promise.all(
    events.map(async (event) => {
      const registeredCount = await EventRegistration.countDocuments({
        event: event._id,
        status: { $in: ['Registered', 'Attended'] },
      })
      await TechEvent.updateOne({ _id: event._id }, { $set: { registeredCount } })
    }),
  )

  await Attempt.updateOne(
    { user: student._id, targetType: 'AssessmentTest', targetId: frontendTest._id },
    {
      $setOnInsert: {
        answers: javaQuestions.map((_question, index) => (index < 17 ? 0 : 1)),
        score: 17,
        percentage: 85,
        correct: 17,
        incorrect: 3,
        total: assessmentQuestions.length,
        startedAt: new Date('2026-11-25T10:00:00+05:30'),
        submittedAt: new Date('2026-11-25T10:27:00+05:30'),
      },
    },
    { upsert: true },
  )
  await Attempt.updateOne(
    { user: student._id, targetType: 'Quiz', targetId: javaQuiz._id },
    {
      $set: {
        answers: javaQuestions.map((_question, index) => (index < 17 ? 0 : 1)),
        score: 17,
        percentage: 85,
        correct: 17,
        incorrect: 3,
        total: javaQuestions.length,
        startedAt: new Date('2026-11-28T10:00:00+05:30'),
        submittedAt: new Date('2026-11-28T10:24:00+05:30'),
      },
    },
    { upsert: true },
  )
}

async function runSeed() {
  assertSeedAllowed(env.NODE_ENV)
  await connectDatabase()
  await seedRolePermissions()
  const users = await seedUsers()
  await seedPlatformData(users)
  console.info('TechSprout demo data is ready.')
  console.info('Super Admin: admin@techsprout.in / Admin@123')
  console.info('Admin: manager@techsprout.in / Admin@123')
  console.info('Educator: educator@techsprout.in / Educator@123')
  console.info('Student: student@techsprout.in / Student@123')
}

void runSeed()
  .catch((error: unknown) => {
    console.error('TechSprout seed failed:', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await mongoose.disconnect()
  })
