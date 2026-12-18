import { IsDateString, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateOccurrenceDto {
  @IsUUID()
  tipoOcorrenciaId: string;

  @IsDateString()
  dataOcorrencia: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  localReferencia?: string;

  @IsString()
  @MaxLength(250)
  endereco: string;

  @IsString()
  @MaxLength(5000)
  descricao: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  informacoesAdicionais?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  anexoUrl?: string;

  @IsOptional()
  @IsUUID()
  animalId?: string;
}
