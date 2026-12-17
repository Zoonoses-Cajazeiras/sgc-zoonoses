import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';

import { AppointmentsService } from './appointments.service.js';

interface AuthenticatedRequest {
  user: {
    id: string;
    organizacaoId: string;
    nome: string;
    email: string;
    papel: string;
  };
}

@Controller('appointments')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('TUTOR')
export class AppointmentsController {
  constructor(
    private readonly appointmentsService: AppointmentsService,
  ) {}

  @Get('my')
  findMyAppointments(
    @Req() request: AuthenticatedRequest,
  ) {
    return this.appointmentsService.findMyAppointments(
      request.user,
    );
  }

  @Get('my/:id')
  findMyAppointment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.appointmentsService.findMyAppointment(
      id,
      request.user,
    );
  }
}