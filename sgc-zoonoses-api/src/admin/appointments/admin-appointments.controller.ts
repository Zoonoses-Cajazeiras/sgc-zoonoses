
import {
    Body,
    Controller,
    Get,
    Post,
    Query,
    Req,
    UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { Roles } from '../../auth/roles.decorator.js';

import { AdminAppointmentsService } from './admin-appointments.service.js';
import { CreateAppointmentDto } from './dto/create-appointment.dto.js';

interface AuthenticatedRequest {
    user: {
        id: string;
        organizacaoId: string;
        nome: string;
        email: string;
        papel: string;
    };
}

@Controller('admin/appointments')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class AdminAppointmentsController {
    constructor(
        private readonly service: AdminAppointmentsService,
    ) { }

   
    @Get('responsaveis')
    listarResponsaveis(@Req() request: AuthenticatedRequest) {
        return this.service.listarResponsaveis(
            request.user.organizacaoId,
        );
    }

    @Get()
    listar(
        @Req() request: AuthenticatedRequest,
        @Query('inicio') inicio?: string,
        @Query('fim') fim?: string,
    ) {
        return this.service.listarAgendamentos(
            request.user.organizacaoId,
            inicio,
            fim,
        );
    }

    @Post()
    criar(
        @Req() request: AuthenticatedRequest,
        @Body() dto: CreateAppointmentDto,
    ) {
        return this.service.criarAgendamento(
            request.user.organizacaoId,
            request.user.id,
            dto,
        );
    }
}
