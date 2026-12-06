import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  Equals,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

/** Tira espaços e passa para minúsculas (o banco já compara e-mails sem diferenciar). */
const normalizarEmail = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );

const aparar = () =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value));

export const TAMANHO_MINIMO_SENHA = 8;
const TAMANHO_MAXIMO_SENHA = 128;

class ComEmail {
  @ApiProperty({ example: 'joao@exemplo.com' })
  @normalizarEmail()
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  @MaxLength(255, { message: 'O e-mail pode ter no máximo 255 caracteres.' })
  email!: string;
}

export class CadastroDto extends ComEmail {
  @ApiProperty({ minLength: TAMANHO_MINIMO_SENHA, example: 'umaSenhaForte123' })
  @IsString({ message: 'Informe uma senha.' })
  @MinLength(TAMANHO_MINIMO_SENHA, {
    message: `A senha deve ter pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.`,
  })
  @MaxLength(TAMANHO_MAXIMO_SENHA, {
    message: `A senha pode ter no máximo ${TAMANHO_MAXIMO_SENHA} caracteres.`,
  })
  senha!: string;

  @ApiProperty({ example: 'João Silva' })
  @aparar()
  @IsString({ message: 'Informe seu nome.' })
  @Length(2, 100, { message: 'O nome deve ter entre 2 e 100 caracteres.' })
  nome!: string;

  @ApiProperty({ example: 'Thethê Forminhas' })
  @aparar()
  @IsString({ message: 'Informe o nome da empresa.' })
  @Length(2, 100, { message: 'O nome da empresa deve ter entre 2 e 100 caracteres.' })
  nome_empresa!: string;

  @ApiProperty({ example: 2 })
  @IsInt({ message: 'Escolha o tipo de negócio.' })
  id_tipo_negocio!: number;

  @ApiProperty({ example: true, description: 'Aceite dos Termos de Uso e da Política de Privacidade.' })
  @Equals(true, { message: 'Você precisa aceitar os Termos de Uso e a Política de Privacidade.' })
  aceite_termos!: boolean;
}

export class LoginDto extends ComEmail {
  @ApiProperty()
  @IsString({ message: 'Informe sua senha.' })
  @IsNotEmpty({ message: 'Informe sua senha.' })
  @MaxLength(TAMANHO_MAXIMO_SENHA, { message: 'E-mail ou senha incorretos.' })
  senha!: string;
}

export class RecuperarSenhaDto extends ComEmail {}

export class VerificarCodigoDto extends ComEmail {
  @ApiProperty({ example: '123456' })
  @IsString({ message: 'Informe o código.' })
  @Matches(/^\d{6}$/, { message: 'O código tem 6 números.' })
  codigo!: string;
}

export class RedefinirSenhaDto {
  @ApiProperty({ description: 'Token devolvido por POST /auth/verificar-codigo.' })
  @IsString({ message: 'Solicitação inválida.' })
  @IsNotEmpty({ message: 'Solicitação inválida.' })
  token!: string;

  @ApiProperty({ minLength: TAMANHO_MINIMO_SENHA })
  @IsString({ message: 'Informe a nova senha.' })
  @MinLength(TAMANHO_MINIMO_SENHA, {
    message: `A senha deve ter pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.`,
  })
  @MaxLength(TAMANHO_MAXIMO_SENHA, {
    message: `A senha pode ter no máximo ${TAMANHO_MAXIMO_SENHA} caracteres.`,
  })
  senha!: string;
}

// ---- Respostas ----

export class MensagemDto {
  @ApiProperty()
  message!: string;
}

export class TokenRedefinicaoDto {
  @ApiProperty({ description: 'Use em POST /auth/redefinir-senha. Vale por 15 minutos.' })
  token!: string;
}
