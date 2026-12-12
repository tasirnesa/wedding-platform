// Runs before each test file. The backend validates its environment when the
// AppModule is imported, so the required variables must exist before then.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://user:pass@localhost:5432/wedding_platform';
