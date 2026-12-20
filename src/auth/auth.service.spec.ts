import { JwtService } from '@nestjs/jwt';
import * as nodemailer from 'nodemailer';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

jest.mock('nodemailer');

describe('AuthService.forgotPassword', () => {
  const env = process.env;
  const sendMail = jest.fn();

  beforeEach(() => {
    process.env = { ...env };
    sendMail.mockReset();
    (nodemailer.createTransport as jest.Mock).mockReturnValue({ sendMail });
  });

  afterAll(() => {
    process.env = env;
  });

  async function sentText() {
    const users = {
      findByEmail: () =>
        Promise.resolve({ id: 1, email: 'a@b.test', isActive: true }),
      setResetToken: () => Promise.resolve(),
    } as unknown as UsersService;

    await new AuthService(users, {} as JwtService).forgotPassword({
      email: 'a@b.test',
      outletSlug: 'bakers',
    });

    return (sendMail.mock.calls[0] as [{ text: string }])[0].text;
  }

  it('links to DASHBOARD_URL when FRONTEND_URL is the CORS wildcard', async () => {
    process.env.FRONTEND_URL = '*';
    process.env.DASHBOARD_URL = 'https://dashboard.test';

    expect(await sentText()).toMatch(
      /\nhttps:\/\/dashboard\.test\/signin\/bakers\/reset-password\?token=[0-9a-f]{64}\n/,
    );
  });

  it('falls back to FRONTEND_URL', async () => {
    process.env.FRONTEND_URL = 'http://localhost:3000';
    delete process.env.DASHBOARD_URL;

    expect(await sentText()).toContain(
      '\nhttp://localhost:3000/signin/bakers/',
    );
  });
});
