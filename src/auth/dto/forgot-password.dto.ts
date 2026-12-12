import { IsEmail, Matches } from 'class-validator';

export class ForgotPasswordDto {
  @IsEmail()
  email: string;

  // Goes into the emailed link, so only allow slug characters.
  @Matches(/^[a-z0-9-]{1,60}$/)
  outletSlug: string;
}
