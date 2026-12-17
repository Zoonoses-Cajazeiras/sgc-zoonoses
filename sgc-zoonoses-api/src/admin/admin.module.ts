
import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthModule } from '../auth/auth.module.js';

import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';

import { AdminSolicitationsController } from './solicitations/admin-solicitations.controller.js';
import { AdminSolicitationsService } from './solicitations/admin-solicitations.service.js';

import { AdminOccurrencesController } from './occurrences/admin-occurrences.controller.js';
import { AdminOccurrencesService } from './occurrences/admin-occurrences.service.js';

import { AdminAppointmentsController } from './appointments/admin-appointments.controller.js';
import { AdminAppointmentsService } from './appointments/admin-appointments.service.js';

import { AdminReportsController } from './reports/admin-reports.controller.js';
import { AdminReportsService } from './reports/admin-reports.service.js';

@Module({
    imports: [PrismaModule, AuthModule],
    controllers: [
        AdminController,
        AdminSolicitationsController,
        AdminOccurrencesController,
        AdminAppointmentsController,
        AdminReportsController,
    ],
    providers: [
        AdminService,
        AdminSolicitationsService,
        AdminOccurrencesService,
        AdminAppointmentsService,
        AdminReportsService,
    ],
})
export class AdminModule {}
