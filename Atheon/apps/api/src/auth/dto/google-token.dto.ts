import { IsString, Length } from 'class-validator';

export class GoogleTokenDto {
  @IsString()
  @Length(1, 16384)
  idToken: string;
}
