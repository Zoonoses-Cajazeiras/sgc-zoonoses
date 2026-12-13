import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';

import { CreateOccurrenceDto } from './dto/create-occurrence.dto.js';
import { OccurrencesService } from './occurrences.service.js';

interface AuthenticatedRequest {
  user: {
    id: string;
    organizacaoId: string;
    nome: string;
    email: string;
    papel: string;
  };
}

@Controller('occurrences')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('TUTOR')
export class OccurrencesController {
  constructor(private readonly occurrencesService: OccurrencesService) {}

  @Get('types')
  listarTipos(@Req() request: AuthenticatedRequest) {
    return this.occurrencesService.listarTipos(request.user);
  }

  @Post()
  create(@Body() dto: CreateOccurrenceDto, @Req() request: AuthenticatedRequest) {
    return this.occurrencesService.create(dto, request.user);
  }

  @Get('my')
  findMy(@Req() request: AuthenticatedRequest) {
    return this.occurrencesService.findMy(request.user);
  }

  @Get('my/:id')
  findMyOne(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.occurrencesService.findMyOne(id, request.user);
  }
}
