import { IsString, MaxLength, MinLength } from 'class-validator';

export class AddOccurrenceNoteDto {
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  observacao: string;
}
