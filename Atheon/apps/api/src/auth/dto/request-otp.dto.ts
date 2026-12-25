import { IsEmail, IsIn } from 'class-validator';

export class RequestOtpDto {
  @IsEmail()
  email: string;

  @IsIn(['SIGNUP', 'LOGIN'])
  purpose: 'SIGNUP' | 'LOGIN';
}