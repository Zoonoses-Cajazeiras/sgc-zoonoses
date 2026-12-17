import {
    Controller,
    Get,
    Query,
    Req,
    UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { Roles } from '../../auth/roles.decorator.js';

import { AdminReportsService } from './admin-reports.service.js';

interface AuthenticatedRequest {
    user: {
        id: string;
        organizacaoId: string;
        nome: string;
        email: string;
        papel: string;
    };
}

@Controller('admin/reports')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class AdminReportsController {
    constructor(
        private readonly service: AdminReportsService,
    ) {}

    @Get('summary')
    gerarResumo(
        @Req() request: AuthenticatedRequest,
        @Query('inicio') inicio?: string,
        @Query('fim') fim?: string,
    ) {
        return this.service.gerarResumo(
            request.user.organizacaoId,
            inicio,
            fim,
        );
    }
}