import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { VariaveisAmbiente } from '../config/variaveis-ambiente.js';
import { InstrucoesUpload, StorageService, validarChave } from './storage.service.js';

/** Validade da URL pré-assinada, em segundos. */
const VALIDADE_URL_UPLOAD = 5 * 60;

/**
 * Driver de produção: o navegador envia o arquivo direto para o S3 com uma URL pré-assinada.
 * O tipo e o tamanho do arquivo entram na assinatura, então o S3 recusa um envio diferente.
 * Ainda não testado contra um bucket real (será validado quando houver bucket de desenvolvimento).
 */
@Injectable()
export class StorageS3Service extends StorageService {
  private readonly cliente: S3Client;
  private readonly bucket: string;
  private readonly urlPublicaBase: string;

  constructor(config: ConfigService<VariaveisAmbiente, true>) {
    super();
    const accessKeyId = config.get('S3_ACCESS_KEY_ID', { infer: true });
    const secretAccessKey = config.get('S3_SECRET_ACCESS_KEY', { infer: true });
    this.cliente = new S3Client({
      region: config.get('S3_REGION', { infer: true }),
      // Sem chaves, o SDK usa a cadeia padrão de credenciais (ex.: papel IAM da tarefa no ECS).
      credentials: accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey } : undefined,
    });
    this.bucket = config.getOrThrow<string>('S3_BUCKET');
    this.urlPublicaBase = config.getOrThrow<string>('S3_PUBLIC_URL').replace(/\/+$/, '');
  }

  async prepararUpload(chave: string, contentType: string, tamanho: number): Promise<InstrucoesUpload> {
    validarChave(chave);
    const comando = new PutObjectCommand({
      Bucket: this.bucket,
      Key: chave,
      ContentType: contentType,
      ContentLength: tamanho,
    });
    const urlUpload = await getSignedUrl(this.cliente, comando, { expiresIn: VALIDADE_URL_UPLOAD });
    return {
      driver: 's3',
      chave,
      urlUpload,
      metodo: 'PUT',
      headers: { 'Content-Type': contentType },
      incluirCredenciais: false,
      urlPublica: this.urlPublica(chave),
    };
  }

  async salvar(chave: string, conteudo: Buffer, contentType: string): Promise<void> {
    validarChave(chave);
    await this.cliente.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: chave, Body: conteudo, ContentType: contentType }),
    );
  }

  async remover(chave: string): Promise<void> {
    validarChave(chave);
    await this.cliente.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: chave }));
  }

  async removerPorPrefixo(prefixo: string): Promise<void> {
    const prefixoNormalizado = prefixo.replace(/\/+$/, '') + '/';
    validarChave(prefixoNormalizado.slice(0, -1));
    let continuationToken: string | undefined;
    do {
      const lista = await this.cliente.send(
        new ListObjectsV2Command({
          Bucket: this.bucket,
          Prefix: prefixoNormalizado,
          ContinuationToken: continuationToken,
        }),
      );
      const objetos = (lista.Contents ?? []).flatMap((o) => (o.Key ? [{ Key: o.Key }] : []));
      if (objetos.length > 0) {
        await this.cliente.send(
          new DeleteObjectsCommand({ Bucket: this.bucket, Delete: { Objects: objetos, Quiet: true } }),
        );
      }
      continuationToken = lista.IsTruncated ? lista.NextContinuationToken : undefined;
    } while (continuationToken);
  }

  urlPublica(chave: string): string {
    return `${this.urlPublicaBase}/${chave}`;
  }

  chaveDaUrl(url: string): string | null {
    const base = `${this.urlPublicaBase}/`;
    return url.startsWith(base) ? url.slice(base.length) : null;
  }
}
