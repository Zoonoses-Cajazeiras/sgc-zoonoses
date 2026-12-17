
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateAppointmentDto {
  @IsUUID()
  solicitacaoId: string;

  @IsDateString()
  data: string;

  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'Horário inicial inválido. Utilize HH:mm.',
  })
  horaInicio: string;

  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'Horário final inválido. Utilize HH:mm.',
  })
  horaFim: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(250)
  local: string;

  @IsOptional()
  @IsUUID()
  equipeId?: string;

  @IsOptional()
  @IsUUID()
  responsavelUsuarioId?: string;

  @IsOptional()
  @IsUUID()
  recursoId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  observacoes?: string;
}
