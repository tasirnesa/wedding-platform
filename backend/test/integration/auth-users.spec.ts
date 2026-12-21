import { ForbiddenException, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { AuthSession, AuthUser, ManagedUserSummary } from '@wedora/shared';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { AuthService } from '../../src/modules/auth/auth.service';
import { UsersService } from '../../src/modules/users/users.service';
import { PrismaService } from '../../src/prisma/prisma.service';

const adminUser: AuthUser = {
  id: 'admin-1',
  fullName: 'Platform Admin',
  email: 'admin@wedora.et',
  phone: '+251911000001',
  status: 'active',
  platformRoles: ['admin'],
  organizations: [
    {
      id: 'org-admin',
      name: 'Admin Org',
      slug: 'admin-org',
      organizationType: 'individual',
      role: 'owner',
    },
  ],
  createdAt: '2026-12-15T10:00:00.000Z',
};

const customerUser: AuthUser = {
  id: 'cust-1',
  fullName: 'Abel Mekonnen',
  email: 'abel@wedora.et',
  phone: '+251911223344',
  status: 'active',
  platformRoles: ['customer'],
  organizations: [
    {
      id: 'org-abel',
      name: 'Abel & Helen',
      slug: 'abel-helen',
      organizationType: 'individual',
      role: 'owner',
    },
  ],
  createdAt: '2026-12-15T10:00:00.000Z',
};

const managedSummary: ManagedUserSummary = {
  id: 'cust-1',
  fullName: 'Abel Mekonnen',
  email: 'abel@wedora.et',
  phone: '+251911223344',
  status: 'active',
  platformRoles: ['customer'],
  weddingCount: 1,
  createdAt: '2026-12-15T10:00:00.000Z',
};

describe('/api/auth and /api/users', () => {
  let app: INestApplication;
  let auth: {
    getSetupStatus: jest.Mock;
    setupAdmin: jest.Mock;
    register: jest.Mock;
    login: jest.Mock;
    refresh: jest.Mock;
    logout: jest.Mock;
    verifyBearerToken: jest.Mock;
  };
  let users: {
    listUsers: jest.Mock;
    createUser: jest.Mock;
    updateUser: jest.Mock;
  };

  beforeAll(async () => {
    auth = {
      getSetupStatus: jest.fn(),
      setupAdmin: jest.fn(),
      register: jest.fn(),
      login: jest.fn(),
      refresh: jest.fn(),
      logout: jest.fn(),
      verifyBearerToken: jest.fn(),
    };
    users = {
      listUsers: jest.fn(),
      createUser: jest.fn(),
      updateUser: jest.fn(),
    };

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({ $queryRaw: jest.fn() })
      .overrideProvider(AuthService)
      .useValue(auth)
      .overrideProvider(UsersService)
      .useValue(users)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    app.useLogger(false);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('exposes setup-status and setup-admin', async () => {
    auth.getSetupStatus.mockResolvedValue({ hasAdmin: false });
    await request(app.getHttpServer())
      .get('/api/auth/setup-status')
      .expect(200)
      .expect({ hasAdmin: false });

    const session: AuthSession = {
      accessToken: 'admin-token',
      refreshToken: 'refresh-admin',
      user: adminUser,
    };
    auth.setupAdmin.mockResolvedValue(session);

    await request(app.getHttpServer())
      .post('/api/auth/setup-admin')
      .send({
        fullName: 'Platform Admin',
        email: 'admin@wedora.et',
        password: 'password123',
      })
      .expect(201)
      .expect(session);
  });

  it('rejects /api/auth/setup-admin cleanly when already initialized', async () => {
    auth.setupAdmin.mockRejectedValue(new ForbiddenException('An admin account already exists'));

    await request(app.getHttpServer())
      .post('/api/auth/setup-admin')
      .send({
        fullName: 'Another Admin',
        email: 'admin2@wedora.et',
        password: 'password123',
      })
      .expect(403);
  });

  it('registers, logs in, and returns /api/auth/me with Bearer token', async () => {
    const session: AuthSession = {
      accessToken: 'cust-token',
      refreshToken: 'cust-refresh',
      user: customerUser,
    };
    auth.register.mockResolvedValue(session);
    auth.login.mockResolvedValue(session);
    auth.verifyBearerToken.mockResolvedValue(customerUser);

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: 'Abel Mekonnen',
        email: 'abel@wedora.et',
        password: 'password123',
        organizationType: 'individual',
      })
      .expect(201)
      .expect(session);

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ identifier: 'abel@wedora.et', password: 'password123' })
      .expect(200)
      .expect(session);

    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', 'Bearer cust-token')
      .expect(200)
      .expect(customerUser);
  });

  it('blocks unauthenticated and customer access to /api/users, and allows admin access', async () => {
    await request(app.getHttpServer()).get('/api/users').expect(401);

    auth.verifyBearerToken.mockResolvedValueOnce(customerUser);
    await request(app.getHttpServer())
      .get('/api/users')
      .set('Authorization', 'Bearer cust-token')
      .expect(403);

    auth.verifyBearerToken.mockResolvedValue(adminUser);
    users.listUsers.mockResolvedValue([managedSummary]);
    await request(app.getHttpServer())
      .get('/api/users')
      .set('Authorization', 'Bearer admin-token')
      .expect(200)
      .expect([managedSummary]);

    users.createUser.mockResolvedValue(managedSummary);
    await request(app.getHttpServer())
      .post('/api/users')
      .set('Authorization', 'Bearer admin-token')
      .send({
        fullName: 'Abel Mekonnen',
        email: 'abel@wedora.et',
        password: 'password123',
        platformRole: 'customer',
      })
      .expect(201)
      .expect(managedSummary);

    users.updateUser.mockResolvedValue({ ...managedSummary, status: 'suspended' });
    await request(app.getHttpServer())
      .patch('/api/users/cust-1')
      .set('Authorization', 'Bearer admin-token')
      .send({ status: 'suspended' })
      .expect(200)
      .expect({ ...managedSummary, status: 'suspended' });
  });
});
