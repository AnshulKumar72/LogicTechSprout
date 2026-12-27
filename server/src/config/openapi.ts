export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'TechSprout API',
    version: '1.0.0',
    description: 'REST API foundation for the TechSprout learning and career platform.',
  },
  servers: [{ url: '/api/v1' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      accessCookie: { type: 'apiKey', in: 'cookie', name: 'techsproutAccess' },
      refreshCookie: { type: 'apiKey', in: 'cookie', name: 'techsproutRefresh' },
    },
  },
  paths: {
    '/public/settings': {
      get: {
        summary: 'Read public module and registration settings',
        responses: { '200': { description: 'Public settings.' } },
      },
    },
    '/public/stats': {
      get: {
        summary: 'Read live platform statistics',
        responses: { '200': { description: 'Public statistics.' } },
      },
    },
    '/internships': {
      get: {
        summary: 'List active internships with search and pagination',
        responses: { '200': { description: 'Paged internship listings.' } },
      },
    },
    '/internships/{id}': {
      get: {
        summary: 'Get an active internship',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Internship details.' },
          '404': { description: 'Not found.' },
        },
      },
    },
    '/jobs': {
      get: {
        summary: 'List active jobs with search, mode filters, and pagination',
        responses: {
          '200': { description: 'Paged job listings.' },
          '404': { description: 'Jobs module disabled.' },
        },
      },
    },
    '/jobs/{id}': {
      get: {
        summary: 'Get an active job',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Job details.' }, '404': { description: 'Not found.' } },
      },
    },
    '/courses': {
      get: {
        summary: 'List active courses with search, category filters, and pagination',
        responses: { '200': { description: 'Paged course listings.' } },
      },
    },
    '/courses/{id}': {
      get: {
        summary: 'Get an active course and its syllabus',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Course details.' },
          '404': { description: 'Not found.' },
        },
      },
    },
    '/events': {
      get: {
        summary: 'List upcoming events with search and type filters',
        responses: {
          '200': { description: 'Paged event listings.' },
          '404': { description: 'Events module disabled.' },
        },
      },
    },
    '/events/{id}': {
      get: {
        summary: 'Get an upcoming event',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Event details.' },
          '404': { description: 'Not found.' },
        },
      },
    },
    '/applications': {
      post: {
        summary: 'Apply to an active internship or job as a student',
        security: [{ bearerAuth: [] }],
        responses: {
          '201': { description: 'Application submitted.' },
          '200': { description: 'The student has already applied to this opportunity.' },
          '401': { description: 'Unauthenticated.' },
        },
      },
    },
    '/enrollments': {
      post: {
        summary: 'Enroll as a student in an active course',
        security: [{ bearerAuth: [] }],
        responses: {
          '201': { description: 'Enrollment created.' },
          '401': { description: 'Unauthenticated.' },
        },
      },
    },
    '/enrollments/{courseId}': {
      get: {
        summary: 'Read the current student enrollment for a course',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'courseId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Enrollment or null.' },
          '401': { description: 'Unauthenticated.' },
        },
      },
    },
    '/enrollments/{courseId}/lessons': {
      patch: {
        summary: 'Mark an enrolled course lesson complete',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'courseId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Enrollment progress updated.' },
          '403': { description: 'Enrollment required.' },
        },
      },
    },
    '/events/{id}/register': {
      post: {
        summary: 'Register a student for an upcoming event',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '201': {
            description:
              'Registration saved; confirmation email status is reported in the response.',
          },
          '409': { description: 'Event at capacity.' },
        },
      },
    },
    '/student/dashboard': {
      get: {
        summary: 'Load the authenticated student dashboard and summary cards',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Student stats, learning progress, events, and notifications.' },
          '403': { description: 'Student role required.' },
        },
      },
    },
    '/student/applications': {
      get: {
        summary: 'List the authenticated student applications with target and status filtering',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'targetType',
            in: 'query',
            schema: { type: 'string', enum: ['internship', 'job'] },
          },
          {
            name: 'targetIds',
            in: 'query',
            description: 'Comma-separated listing IDs to limit the application results.',
            schema: { type: 'string' },
          },
          {
            name: 'status',
            in: 'query',
            schema: {
              type: 'string',
              enum: [
                'Applied',
                'Pending',
                'Under Review',
                'Shortlisted',
                'Interviewed',
                'Offer',
                'Rejected',
                'Hired',
                'Withdrawn',
              ],
            },
          },
        ],
        responses: { '200': { description: 'Paged applications and opportunity details.' } },
      },
    },
    '/student/courses': {
      get: {
        summary: 'List the authenticated student course enrollments and progress',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'status',
            in: 'query',
            schema: { type: 'string', enum: ['Enrolled', 'In Progress', 'Completed'] },
          },
        ],
        responses: { '200': { description: 'Paged enrolled courses and learning progress.' } },
      },
    },
    '/student/applications/{id}': {
      delete: {
        summary:
          'Withdraw an unreviewed application without allowing another internship application',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Application withdrawn.' },
          '409': { description: 'Reviewed applications cannot be withdrawn.' },
        },
      },
    },
    '/student/events': {
      get: {
        summary: 'List registered and attended events for the authenticated student',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Event registrations with event details.' } },
      },
    },
    '/student/events/registrations/{id}': {
      delete: {
        summary: 'Cancel the authenticated student event registration',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Registration cancelled.' },
          '409': { description: 'Registration is no longer cancellable.' },
        },
      },
    },
    '/student/certificates': {
      get: {
        summary: 'List certificates belonging to the authenticated student',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Student certificate records.' } },
      },
    },
    '/student/profile': {
      get: {
        summary: 'Read the authenticated student profile',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Student profile.' } },
      },
      patch: {
        summary: 'Update the authenticated student profile',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Updated student profile.' } },
      },
    },
    '/profile': {
      get: {
        summary: 'Read the authenticated student profile',
        security: [{ accessCookie: [] }],
        responses: { '200': { description: 'Student profile and completion status.' } },
      },
      put: {
        summary: 'Update the authenticated student profile',
        security: [{ accessCookie: [] }],
        responses: { '200': { description: 'Updated profile and completion percentage.' } },
      },
    },
    '/student/profile/password': {
      post: {
        summary: 'Change the authenticated student password and invalidate refresh sessions',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Password changed; sign in again.' },
          '400': { description: 'Current password is incorrect.' },
        },
      },
    },
    '/tests': {
      get: {
        summary: 'List scheduled tests assigned to the authenticated student',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Available tests with schedule metadata.' },
          '403': { description: 'Student role required.' },
        },
      },
    },
    '/tests/{id}': {
      get: {
        summary: 'Read test metadata without exposing question answers',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Test details and availability.' },
          '404': { description: 'Test not found or not assigned.' },
        },
      },
    },
    '/quizzes': {
      get: {
        summary: 'List published quizzes for the authenticated student',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Published quiz catalog.' } },
      },
    },
    '/quizzes/{id}': {
      get: {
        summary: 'Read published quiz metadata without exposing correct answers',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Quiz details.' },
          '404': { description: 'Quiz not found.' },
        },
      },
    },
    '/attempts/start': {
      post: {
        summary: 'Start or resume a timed assessment attempt',
        security: [{ bearerAuth: [] }],
        responses: {
          '201': { description: 'Attempt created with sanitized questions.' },
          '200': { description: 'Existing attempt resumed or expired attempt submitted.' },
          '409': { description: 'Not yet scheduled or attempt limit reached.' },
        },
      },
    },
    '/attempts/{id}/answers': {
      patch: {
        summary: 'Autosave answers for the authenticated student attempt',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Answers saved, or expired attempt server-scored.' },
          '409': { description: 'Attempt already submitted.' },
        },
      },
    },
    '/attempts/{id}/submit': {
      post: {
        summary: 'Submit and score an attempt on the server',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Server-scored result.' },
          '404': { description: 'Attempt not found.' },
        },
      },
    },
    '/attempts/{id}/result': {
      get: {
        summary: 'Read a submitted attempt score and detailed answer review',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Score, pass status, certificate, and answer explanations.' },
          '409': { description: 'Attempt is still in progress.' },
        },
      },
    },
    '/contact': {
      post: {
        summary: 'Save a contact message and notify the platform team',
        responses: {
          '201': { description: 'Message saved.' },
          '400': { description: 'Invalid form data.' },
          '429': { description: 'Rate limit exceeded.' },
        },
      },
    },
    '/inquiries': {
      post: {
        summary: 'Save a software-services quote request',
        responses: {
          '201': { description: 'Inquiry saved.' },
          '400': { description: 'Invalid form data.' },
          '429': { description: 'Rate limit exceeded.' },
        },
      },
    },
    '/educator-requests': {
      post: {
        summary: 'Submit an educator application',
        responses: {
          '201': { description: 'Educator application saved.' },
          '400': { description: 'Invalid form data.' },
          '429': { description: 'Rate limit exceeded.' },
        },
      },
    },
    '/auth/register': {
      post: {
        summary: 'Create a student account',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', minLength: 2 },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 8 },
                },
              },
            },
          },
        },
        responses: {
          '201': { description: 'Account created; access and refresh cookies are set.' },
          '400': { description: 'Invalid input.' },
          '403': { description: 'Registrations disabled.' },
        },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Sign in and set HTTP-only access and refresh cookies',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string' },
                  rememberMe: { type: 'boolean', default: false },
                  portal: {
                    type: 'string',
                    enum: ['Student', 'Educator', 'Recruiter', 'Admin'],
                  },
                },
              },
              '/auth/google': {
                post: {
                  summary: 'Verify a Google Identity Services ID token and sign in',
                  responses: {
                    '200': { description: 'Verified Google user and HTTP-only session cookies.' },
                    '401': { description: 'Google token is invalid or email is not verified.' },
                  },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description:
              'Signed in. Refresh token is set in an httpOnly cookie; Remember me controls browser persistence.',
          },
          '401': { description: 'Invalid credentials.' },
        },
      },
    },
    '/auth/refresh': {
      post: {
        summary: 'Validate the refresh cookie and issue a new access token',
        security: [{ refreshCookie: [] }],
        responses: {
          '200': {
            description: 'Access token refreshed; the existing refresh cookie remains valid.',
          },
          '401': { description: 'Invalid session.' },
        },
      },
    },
    '/auth/me': {
      get: {
        summary: 'Get the current authenticated user',
        security: [{ accessCookie: [] }],
        responses: {
          '200': { description: 'Current user.' },
          '401': { description: 'Unauthenticated.' },
        },
        '/auth/logout': {
          post: {
            summary: 'Clear the authenticated HTTP-only session cookies',
            security: [{ accessCookie: [] }],
            responses: { '200': { description: 'Signed out.' } },
          },
        },
      },
    },
    '/admin/dashboard': {
      get: {
        summary: 'Read live administrator dashboard KPIs, chart series, and recent activity',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Dashboard data.' },
          '403': { description: 'Administrator reports permission required.' },
        },
      },
      '/admin/educators': {
        get: {
          summary: 'List active educator accounts for course assignment',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Educator accounts.' } },
        },
      },
      '/admin/recipients': {
        get: {
          summary: 'List user accounts for certificate assignment',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Certificate recipient accounts.' } },
        },
      },
    },
    '/admin/educator-requests': {
      get: {
        summary: 'List and filter educator applications (Admin or Super Admin)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          {
            name: 'status',
            in: 'query',
            schema: { type: 'string', enum: ['Pending', 'Approved', 'Rejected', 'all'] },
          },
        ],
        responses: { '200': { description: 'Paged educator applications.' } },
      },
    },
    '/admin/educator-requests/{id}': {
      patch: {
        summary: 'Approve or reject an educator application',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': {
            description:
              'Application reviewed; approval provisions or promotes an educator account.',
          },
          '409': {
            description: 'Application already reviewed or applicant account cannot be promoted.',
          },
        },
      },
    },
    '/educator/dashboard': {
      get: {
        summary: 'Read educator-owned teaching metrics and recent activity',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Educator dashboard.' } },
      },
    },
    '/educator/courses': {
      get: {
        summary: 'List the authenticated educator’s courses',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50 } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Paged owned courses.' } },
      },
      post: {
        summary: 'Create a draft or pending course submission',
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Course submitted for review.' } },
      },
    },
    '/educator/courses/{id}': {
      patch: {
        summary: 'Update an owned course without changing its instructor',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Course updated.' },
          '404': { description: 'Owned course not found.' },
        },
      },
      delete: {
        summary: 'Delete an owned course with no enrollments',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Course deleted.' },
          '409': { description: 'Course has enrollments.' },
        },
      },
    },
    '/educator/workshops': {
      get: {
        summary: 'List workshops owned by the authenticated educator',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50 } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Paged owned workshops.' } },
      },
      post: {
        summary: 'Create an educator-owned workshop or event',
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Workshop created.' } },
      },
    },
    '/educator/workshops/{id}': {
      patch: {
        summary: 'Update an owned workshop',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Workshop updated.' } },
      },
      delete: {
        summary: 'Delete an owned workshop with no active registrations',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Workshop deleted.' },
          '409': { description: 'Workshop has active registrations.' },
        },
      },
    },
    '/educator/quizzes': {
      get: {
        summary: 'List quizzes created by the educator or linked to an owned course',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50 } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Paged owned quizzes.' } },
      },
      post: {
        summary: 'Create an educator-owned quiz',
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Quiz created.' } },
      },
    },
    '/educator/quizzes/{id}': {
      patch: {
        summary: 'Update an owned quiz',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Quiz updated.' } },
      },
      delete: {
        summary: 'Delete an owned quiz with no attempts',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Quiz deleted.' },
          '409': { description: 'Quiz has learner attempts.' },
        },
      },
    },
    '/educator/students': {
      get: {
        summary: 'List students enrolled in the educator’s courses',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50 } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Paged course enrollments.' } },
      },
    },
    '/educator/earnings': {
      get: {
        summary: 'Read estimated course revenue based on current prices and enrollments',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Estimated earnings by course.' } },
      },
    },
    '/admin/reports': {
      get: {
        summary: 'Read filtered platform analytics and export-ready report data',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'from', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'to', in: 'query', schema: { type: 'string', format: 'date-time' } },
        ],
        responses: { '200': { description: 'Analytics and report data.' } },
      },
    },
    '/admin/resources/{resource}': {
      get: {
        summary: 'List and filter an administrator-managed resource',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'resource',
            in: 'path',
            required: true,
            schema: {
              type: 'string',
              enum: [
                'internships',
                'jobs',
                'courses',
                'events',
                'tests',
                'quizzes',
                'certificates',
              ],
            },
          },
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string' } },
          { name: 'sortBy', in: 'query', schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Paged resource records.' } },
      },
      post: {
        summary: 'Create a resource record',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'resource',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: { '201': { description: 'Resource created.' } },
      },
    },
    '/admin/resources/{resource}/{id}': {
      patch: {
        summary: 'Update a resource record',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'resource', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Resource updated.' } },
      },
      delete: {
        summary: 'Delete a resource record or revoke a certificate',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'resource', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Resource deleted or certificate revoked.' } },
      },
    },
    '/admin/users': {
      get: {
        summary: 'Search and paginate users (Super Admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'role', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string' } },
          { name: 'sortBy', in: 'query', schema: { type: 'string' } },
          { name: 'order', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
        ],
        responses: { '200': { description: 'Paged user records.' } },
      },
      post: {
        summary: 'Create a user account (Super Admin only)',
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'User created.' } },
      },
    },
    '/admin/users/{id}': {
      patch: {
        summary: 'Update a user role, status, or profile (Super Admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'User updated.' } },
      },
      delete: {
        summary: 'Delete a user (Super Admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'User deleted.' } },
      },
    },
    '/admin/users/{id}/password-reset': {
      post: {
        summary: 'Send a password reset email to a user (Super Admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Password reset email requested.' } },
      },
    },
    '/admin/applications': {
      get: {
        summary: 'List applications for an internship or job',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'targetType',
            in: 'query',
            schema: { type: 'string', enum: ['internship', 'job'] },
          },
          { name: 'targetId', in: 'query', schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Applicant records.' } },
      },
    },
    '/admin/applications/{id}': {
      patch: {
        summary: 'Update an applicant status and send an in-app/email notification',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Application updated.' } },
      },
    },
    '/admin/events/{id}/registrations': {
      get: {
        summary: 'List event registrants and attendance status',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Event registrations.' } },
      },
    },
    '/admin/registrations/{id}': {
      patch: {
        summary: 'Mark event attendance',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Attendance updated.' } },
      },
    },
    '/admin/settings': {
      get: {
        summary: 'Read platform settings (Super Admin only)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Module, registration, and platform settings.' } },
      },
      patch: {
        summary: 'Update platform settings (Super Admin only)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Settings updated.' } },
      },
    },
    '/admin/settings/test-smtp': {
      post: {
        summary: 'Send a test email to verify SMTP configuration (Super Admin only)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'SMTP test email sent.' } },
      },
    },
    '/roles': {
      get: {
        summary: 'List role permission matrices',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Role permissions.' },
          '403': { description: 'Super Admin access required.' },
        },
      },
    },
    '/roles/{role}': {
      put: {
        summary: 'Update a role permission matrix',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'role',
            in: 'path',
            required: true,
            schema: {
              type: 'string',
              enum: ['SuperAdmin', 'Admin', 'Educator', 'Recruiter', 'Student'],
            },
          },
        ],
        responses: {
          '200': { description: 'Permissions updated.' },
          '400': { description: 'Invalid permission matrix.' },
          '403': { description: 'Super Admin access required.' },
        },
      },
    },
  },
}
