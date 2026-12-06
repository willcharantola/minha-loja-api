import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  Min,
  MinLength,
  ValidateIf,
  validateSync,
} from 'class-validator';

export enum DriverStorage {
  Local = 'local',
  S3 = 's3',
}

const URL_OPCOES = { require_tld: false, require_protocol: true };

/**
 * Variáveis de ambiente da API. Validadas na subida: se algo obrigatório faltar,
 * a aplicação não inicia e lista o que está errado.
 */
export class VariaveisAmbiente {
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3001;

  /** Origem do front, única liberada no CORS. */
  @IsUrl(URL_OPCOES)
  WEB_URL: string = 'http://localhost:3000';

  /** Endereço público desta API (usado para montar URLs dos arquivos no driver local). */
  @IsUrl(URL_OPCOES)
  API_URL: string = 'http://localhost:3001';

  /** Conexão da API (usuário minhaloja_api). */
  @IsString()
  @IsNotEmpty()
  DATABASE_URL!: string;

  /** Conexão do painel admin (usuário minhaloja_admin). Obrigatória a partir da Fase 7. */
  @IsOptional()
  @IsString()
  DATABASE_URL_ADMIN?: string;

  /** Assina o JWT da sessão do usuário e os tokens de redefinição de senha. */
  @IsString()
  @MinLength(32, { message: 'JWT_SECRET deve ter pelo menos 32 caracteres.' })
  JWT_SECRET!: string;

  /** Obrigatória a partir da Fase 7 (painel admin). */
  @IsOptional()
  @IsString()
  JWT_ADMIN_SECRET?: string;

  /** "production" em produção. Em produção o limite de tentativas nunca é desligado. */
  @IsOptional()
  @IsString()
  NODE_ENV?: string;

  @IsOptional()
  @IsString()
  COOKIE_DOMAIN?: string;

  // Obrigatórias a partir da Fase 6 (login com Google).
  @IsOptional()
  @IsString()
  GOOGLE_CLIENT_ID?: string;

  @IsOptional()
  @IsString()
  GOOGLE_CLIENT_SECRET?: string;

  @IsEnum(DriverStorage)
  STORAGE_DRIVER: DriverStorage = DriverStorage.Local;

  @ValidateIf((o: VariaveisAmbiente) => o.STORAGE_DRIVER === DriverStorage.S3)
  @IsString()
  @IsNotEmpty()
  S3_REGION?: string;

  @ValidateIf((o: VariaveisAmbiente) => o.STORAGE_DRIVER === DriverStorage.S3)
  @IsString()
  @IsNotEmpty()
  S3_BUCKET?: string;

  /** URL pública dos arquivos (domínio do bucket ou CloudFront), sem barra no final. */
  @ValidateIf((o: VariaveisAmbiente) => o.STORAGE_DRIVER === DriverStorage.S3)
  @IsUrl(URL_OPCOES)
  S3_PUBLIC_URL?: string;

  // Opcionais: no ECS, prefira um papel IAM em vez de chaves.
  @IsOptional()
  @IsString()
  S3_ACCESS_KEY_ID?: string;

  @IsOptional()
  @IsString()
  S3_SECRET_ACCESS_KEY?: string;
}

export function validarVariaveisAmbiente(config: Record<string, unknown>): VariaveisAmbiente {
  // Variáveis vazias no .env (ex.: "S3_BUCKET=") contam como não definidas.
  const semVazias = Object.fromEntries(Object.entries(config).filter(([, valor]) => valor !== ''));
  const variaveis = plainToInstance(VariaveisAmbiente, semVazias, {
    enableImplicitConversion: true,
    exposeDefaultValues: true,
  });
  const erros = validateSync(variaveis, { skipMissingProperties: false });
  if (erros.length > 0) {
    const lista = erros
      .map((e) => `  - ${e.property}: ${Object.values(e.constraints ?? {}).join('; ')}`)
      .join('\n');
    throw new Error(`Variáveis de ambiente inválidas ou ausentes:\n${lista}`);
  }
  return variaveis;
}
