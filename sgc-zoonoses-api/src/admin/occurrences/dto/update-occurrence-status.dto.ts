import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

import { StatusOcorrencia } from '../../../generated/prisma/client.js';

export class UpdateOccurrenceStatusDto {
  @IsEnum(StatusOcorrencia)
  status: StatusOcorrencia;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  observacao?: string;
}
