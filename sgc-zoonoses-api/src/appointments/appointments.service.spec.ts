import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import type { PrismaService } from '../prisma/prisma.service.js';

import { AppointmentsService } from './appointments.service.js';

describe('AppointmentsService', () => {
  let service: AppointmentsService;

  const usuario = {
    id: 'usuario-teste',
    organizacaoId: 'organizacao-teste',
    papel: 'TUTOR',
  };

  const tutor = {
    id: 'tutor-teste',
  };

  const agendamento = {
    id: 'agendamento-teste',
    inicio: new Date('2027-01-20T11:00:00Z'),
    fim: new Date('2027-01-20T12:00:00Z'),
    local: 'Nucleo de Zoonoses',
    status: 'AGENDADO',
    solicitacao: {
      id: 'solicitacao-teste',
      protocolo: 'CA-2027-000001',
      status: 'AGENDADA',
      animal: {
        id: 'animal-teste',
        nome: 'Rex',
        especie: 'CAO',
      },
      servico: {
        id: 'servico-teste',
        nome: 'Castracao',
      },
    },
  };

  const prisma = {
    tutor: {
      findFirst: vi.fn(),
    },
    agendamento: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
  };

  beforeEach(() => {
    vi.resetAllMocks();

    service = new AppointmentsService(
      prisma as unknown as PrismaService,
    );

    prisma.tutor.findFirst.mockResolvedValue(tutor);

    prisma.agendamento.findMany.mockResolvedValue([
      agendamento,
    ]);

    prisma.agendamento.findFirst.mockResolvedValue(
      agendamento,
    );
  });

  describe('Listagem de agendamentos', () => {
    it('deve retornar os agendamentos do tutor', async () => {
      const resultado =
        await service.findMyAppointments(usuario);

      expect(resultado).toEqual([agendamento]);
    });

    it('deve identificar o tutor pelo usuario e organizacao', async () => {
      await service.findMyAppointments(usuario);

      expect(prisma.tutor.findFirst).toHaveBeenCalledWith({
        where: {
          usuarioId: usuario.id,
          organizacaoId: usuario.organizacaoId,
        },
        select: {
          id: true,
        },
      });
    });

    it('deve restringir a consulta ao tutor e organizacao', async () => {
      await service.findMyAppointments(usuario);

      expect(
        prisma.agendamento.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            organizacaoId: usuario.organizacaoId,
            solicitacao: {
              organizacaoId: usuario.organizacaoId,
              tutorId: tutor.id,
            },
          },
        }),
      );
    });

    it('deve ordenar os agendamentos pela data de inicio', async () => {
      await service.findMyAppointments(usuario);

      expect(
        prisma.agendamento.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: {
            inicio: 'desc',
          },
        }),
      );
    });

    it('deve retornar lista vazia quando nao houver agendamentos', async () => {
      prisma.agendamento.findMany.mockResolvedValue([]);

      await expect(
        service.findMyAppointments(usuario),
      ).resolves.toEqual([]);
    });

    it('nao deve restringir a consulta a agendamentos ativos', async () => {
      await service.findMyAppointments(usuario);

      const consulta =
        prisma.agendamento.findMany.mock.calls[0][0];

      expect(consulta.where).not.toHaveProperty('status');
    });

    it('deve selecionar somente os dados necessarios', async () => {
      await service.findMyAppointments(usuario);

      const consulta =
        prisma.agendamento.findMany.mock.calls[0][0];

      expect(consulta.select).toEqual(
        expect.objectContaining({
          id: true,
          inicio: true,
          fim: true,
          local: true,
          status: true,
          motivoCancelamento: true,
        }),
      );

      expect(consulta.select).not.toHaveProperty(
        'criadoPorId',
      );

      expect(consulta.select).not.toHaveProperty(
        'observacoes',
      );

      expect(
        consulta.select.responsavelUsuario.select,
      ).toEqual({
        nome: true,
      });
    });
  });

  describe('Detalhamento de agendamento', () => {
    it('deve retornar o agendamento solicitado', async () => {
      const resultado =
        await service.findMyAppointment(
          agendamento.id,
          usuario,
        );

      expect(resultado).toEqual(agendamento);
    });

    it('deve consultar pelo ID, tutor e organizacao', async () => {
      await service.findMyAppointment(
        agendamento.id,
        usuario,
      );

      expect(
        prisma.agendamento.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: agendamento.id,
            organizacaoId: usuario.organizacaoId,
            solicitacao: {
              organizacaoId: usuario.organizacaoId,
              tutorId: tutor.id,
            },
          },
        }),
      );
    });

    it('deve retornar erro quando nao houver agendamento acessivel', async () => {
      prisma.agendamento.findFirst.mockResolvedValue(null);

      await expect(
        service.findMyAppointment(
          'agendamento-inacessivel',
          usuario,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it.each([
      'AGENDADO',
      'CONFIRMADO',
      'REALIZADO',
      'CANCELADO',
      'NAO_COMPARECEU',
    ])('deve permitir consultar o status %s', async (status) => {
      prisma.agendamento.findFirst.mockResolvedValue({
        ...agendamento,
        status,
      });

      const resultado =
        await service.findMyAppointment(
          agendamento.id,
          usuario,
        );

      expect(resultado.status).toBe(status);
    });
  });

  describe('Controle de acesso', () => {
    it.each(['ADMIN', 'EQUIPE'])(
      'deve impedir a listagem pelo papel %s',
      async (papel) => {
        await expect(
          service.findMyAppointments({
            ...usuario,
            papel,
          }),
        ).rejects.toBeInstanceOf(ForbiddenException);

        expect(
          prisma.tutor.findFirst,
        ).not.toHaveBeenCalled();

        expect(
          prisma.agendamento.findMany,
        ).not.toHaveBeenCalled();
      },
    );

    it.each(['ADMIN', 'EQUIPE'])(
      'deve impedir o detalhamento pelo papel %s',
      async (papel) => {
        await expect(
          service.findMyAppointment(
            agendamento.id,
            {
              ...usuario,
              papel,
            },
          ),
        ).rejects.toBeInstanceOf(ForbiddenException);

        expect(
          prisma.agendamento.findFirst,
        ).not.toHaveBeenCalled();
      },
    );

    it('deve impedir a listagem sem perfil de tutor', async () => {
      prisma.tutor.findFirst.mockResolvedValue(null);

      await expect(
        service.findMyAppointments(usuario),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(
        prisma.agendamento.findMany,
      ).not.toHaveBeenCalled();
    });

    it('deve impedir o detalhamento sem perfil de tutor', async () => {
      prisma.tutor.findFirst.mockResolvedValue(null);

      await expect(
        service.findMyAppointment(
          agendamento.id,
          usuario,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(
        prisma.agendamento.findFirst,
      ).not.toHaveBeenCalled();
    });
  });
});