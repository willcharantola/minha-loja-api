import { Injectable } from '@nestjs/common';
import argon2 from 'argon2';

/** Hash de senhas com argon2id (parâmetros padrão da biblioteca, recomendados pela OWASP). */
@Injectable()
export class SenhaService {
  /** Hash usado para gastar o mesmo tempo quando o e-mail não existe (evita descobrir e-mails pelo tempo). */
  private hashFalso: Promise<string> | undefined;

  gerarHash(senha: string): Promise<string> {
    return argon2.hash(senha, { type: argon2.argon2id });
  }

  async conferir(hash: string, senha: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, senha);
    } catch {
      return false;
    }
  }

  /** Executa uma verificação que sempre falha, com o mesmo custo de uma real. */
  async conferirFalso(senha: string): Promise<false> {
    this.hashFalso ??= this.gerarHash('senha-que-nunca-confere');
    await this.conferir(await this.hashFalso, senha);
    return false;
  }
}
