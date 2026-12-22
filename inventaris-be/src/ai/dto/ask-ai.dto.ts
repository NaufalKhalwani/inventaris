import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class AskAiDto {
  @IsString()
  @IsNotEmpty({ message: 'Pertanyaan tidak boleh kosong' })
  @MaxLength(1000, { message: 'Pertanyaan maksimal 1000 karakter' })
  prompt: string;
}
