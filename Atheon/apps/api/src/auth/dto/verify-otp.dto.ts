import { IsEmail, IsIn, IsString, Length, Matches } from 'class-validator';

export class VerifyOtpDto {
  @IsEmail()
  email: string;

  @IsIn(['SIGNUP', 'LOGIN'])
  purpose: 'SIGNUP' | 'LOGIN';

  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  otp: string;
}