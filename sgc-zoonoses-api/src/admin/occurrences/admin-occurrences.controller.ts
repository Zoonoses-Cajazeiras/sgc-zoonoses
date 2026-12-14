import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { Roles } from '../../auth/roles.decorator.js';

import { AdminOccurrencesService } from './admin-occurrences.service.js';
import { AddOccurrenceNoteDto } from './dto/add-occurrence-note.dto.js';
import { UpdateOccurrenceStatusDto } from './dto/update-occurrence-status.dto.js';

interface AuthenticatedRequest {
  user: {
    id: string;
    organizacaoId: string;
    nome: string;
    email: string;
    papel: string;
  };
}

@Controller('admin/occurrences')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class AdminOccurrencesController {
  constructor(private readonly service: AdminOccurrencesService) {}

  @Get()
  listar(
    @Req() request: AuthenticatedRequest,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('tipoId') tipoId?: string,
  ) {
    return this.service.listar(request.user.organizacaoId, page, limit, search, status, tipoId);
  }

  @Get(':id/history')
  historico(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.service.historico(id, request.user.organizacaoId);
  }

  @Patch(':id/status')
  alterarStatus(
    @Param('id') id: string,
    @Body() dto: UpdateOccurrenceStatusDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.alterarStatus(id, request.user.organizacaoId, request.user.id, dto);
  }

  @Post(':id/updates')
  adicionarAtualizacao(
    @Param('id') id: string,
    @Body() dto: AddOccurrenceNoteDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.adicionarAtualizacao(id, request.user.organizacaoId, request.user.id, dto);
  }

  @Get(':id')
  consultar(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.service.consultar(id, request.user.organizacaoId);
  }
}
