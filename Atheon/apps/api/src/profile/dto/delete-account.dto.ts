import { Equals } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class DeleteAccountDto {
  @ApiProperty({ enum: ['DELETE'] })
  @Equals('DELETE')
  confirmation!: string;
}
