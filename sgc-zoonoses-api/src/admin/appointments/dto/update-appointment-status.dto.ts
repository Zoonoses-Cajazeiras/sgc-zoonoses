import {
    IsEnum,
    IsOptional,
    IsString,
    MaxLength,
} from 'class-validator';

import { StatusAgendamento } from '../../../generated/prisma/client.js';

export class UpdateAppointmentStatusDto {
    @IsEnum(StatusAgendamento)
    status: StatusAgendamento;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    motivoCancelamento?: string;
}