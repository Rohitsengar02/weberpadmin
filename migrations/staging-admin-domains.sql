-- Candidate schema for the domains absent from the existing PostgreSQL catalog.
-- Exercise in an isolated database and reconcile source identities before cutover.
BEGIN;

CREATE TABLE books (
  id text PRIMARY KEY, title text NOT NULL, author text NOT NULL,
  isbn text UNIQUE, category text NOT NULL, total integer NOT NULL CHECK (total >= 0),
  available integer NOT NULL CHECK (available BETWEEN 0 AND total),
  shelf text, publisher text, price numeric, cover text, remarks text, description text,
  created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL
);

CREATE TABLE book_loans (
  id text PRIMARY KEY, student_id text NOT NULL REFERENCES students(id),
  book_id text NOT NULL REFERENCES books(id), issue_date timestamptz NOT NULL,
  due_date timestamptz NOT NULL, return_date timestamptz,
  status text NOT NULL CHECK (status IN ('Active','Overdue','Returned','Lost')),
  fine numeric NOT NULL DEFAULT 0, otp text, is_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL
);
CREATE INDEX book_loans_borrower ON book_loans(student_id, issue_date DESC);
CREATE INDEX book_loans_due ON book_loans(due_date) WHERE status IN ('Active','Overdue');

CREATE TABLE library_settings (
  id text PRIMARY KEY, max_books_student integer NOT NULL, max_books_faculty integer NOT NULL,
  issue_duration_days integer NOT NULL, fine_rate_per_day numeric NOT NULL,
  max_fine_limit numeric NOT NULL, allow_renewals boolean NOT NULL, strict_fine boolean NOT NULL,
  auto_reminders boolean NOT NULL, updated_at timestamptz NOT NULL
);

CREATE UNIQUE INDEX library_settings_singleton ON library_settings ((true));
CREATE VIEW library_circulation AS
SELECT l.id AS "_id", l.issue_date AS "issueDate", l.due_date AS "dueDate",
       l.return_date AS "returnDate", l.status, l.is_verified AS "isVerified",
       l.created_at AS "createdAt", l.updated_at AS "updatedAt",
       jsonb_build_object('_id',s.id,'firstName',s.first_name,'lastName',s.last_name,
         'studentId',s.student_id,'admissionNumber',s.admission_number,'email',s.email,
         'selectedProgram',s.selected_program,'selectedBranch',s.selected_branch,
         'enrollmentNo',s.enrollment_number,'contactNumber',s.mobile) AS student,
       jsonb_build_object('_id',b.id,'title',b.title,'author',b.author,'isbn',b.isbn,
         'category',b.category,'shelf',b.shelf,'price',b.price,'total',b.total,'available',b.available) AS book,
       (l.status <> 'Returned' AND l.due_date < now()) AS "isOverdue",
       CASE WHEN l.status='Active' AND l.due_date<now() THEN 'Overdue' ELSE l.status END AS "displayStatus",
       ceil(extract(epoch FROM l.due_date-now())/86400)::int AS "daysRemaining",
       greatest(l.fine, CASE WHEN l.status='Returned' THEN 0 ELSE
         ceil(greatest(0,extract(epoch FROM now()-l.due_date))/86400)
         * coalesce((SELECT fine_rate_per_day FROM library_settings LIMIT 1),5) END)::float8 AS fine
FROM book_loans l JOIN students s ON s.id=l.student_id JOIN books b ON b.id=l.book_id;

CREATE TABLE notices (
  id text PRIMARY KEY, author_id text NOT NULL REFERENCES users(id), title text NOT NULL,
  description text NOT NULL, target_class text, course_id text REFERENCES courses(id),
  branch_id text REFERENCES branches(id), student_id text REFERENCES students(id),
  views integer NOT NULL DEFAULT 0, is_scheduled boolean NOT NULL DEFAULT false,
  scheduled_for timestamptz, attached_file text, created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);
CREATE INDEX notices_inbox ON notices(created_at DESC, id);

CREATE TABLE leave_requests (
  id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id), leave_type text NOT NULL,
  start_date timestamptz NOT NULL, end_date timestamptz NOT NULL, reason text NOT NULL,
  status text NOT NULL CHECK (status IN ('Pending','Approved','Rejected')),
  applied_at timestamptz NOT NULL, created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL
);
CREATE INDEX leave_requests_user ON leave_requests(user_id, applied_at DESC);

CREATE TABLE faculty_assignments (
  id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id),
  course_id text NOT NULL REFERENCES courses(id), subjects text[], designation text,
  status text, joined_date timestamptz, created_at timestamptz, updated_at timestamptz
);

CREATE TABLE exams (
  id text PRIMARY KEY, branch_id text NOT NULL REFERENCES branches(id),
  course_id text NOT NULL REFERENCES courses(id), exam_name text NOT NULL,
  date_sheet jsonb NOT NULL CHECK (jsonb_typeof(date_sheet) = 'array'),
  created_by text REFERENCES users(id), status text NOT NULL CHECK (status IN ('Draft','Published')),
  created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL
);

CREATE TABLE holidays (
  id text PRIMARY KEY, branch_id text NOT NULL REFERENCES branches(id), date date NOT NULL,
  day text NOT NULL, name text NOT NULL, type text NOT NULL, created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL, UNIQUE(branch_id, date)
);

CREATE TABLE inquiries (
  id text PRIMARY KEY, name text NOT NULL, phone text NOT NULL, email text, course text NOT NULL,
  city text NOT NULL, source text NOT NULL, note text, avatar text,
  status text NOT NULL CHECK (status IN ('New','Followup','Resolved','Dropped')),
  created_at timestamptz NOT NULL
);
CREATE INDEX inquiries_recent ON inquiries(created_at DESC, id);

CREATE TABLE attendance_archive (
  id text PRIMARY KEY, original_id text, reset_batch text, student_id text NOT NULL,
  student_roll text, student_name text, date timestamptz NOT NULL, status text NOT NULL,
  is_late boolean NOT NULL DEFAULT false, department text, course text, section text,
  subject text, subject_code text, deleted_at timestamptz NOT NULL, reset_reason text,
  created_at timestamptz, updated_at timestamptz
);
COMMIT;
