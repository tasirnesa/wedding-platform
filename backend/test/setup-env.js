// Runs before each test file. The backend validates its environment when the
// AppModule is imported, so the required variables must exist before then.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://user:pass@localhost:5432/wedding_platform';
// Photos saved during a test go to a temporary folder, never into the project.
process.env.UPLOAD_DIR ??= require('node:path').join(
  require('node:os').tmpdir(),
  'wedora-backend-test-uploads',
);
