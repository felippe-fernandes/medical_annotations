/**
 * O bucket privado dos exames no Cloudflare R2. Só o servidor usa. Nada aqui é público: o
 * arquivo sai por um endereço assinado que vale dois minutos, ou passa pelo servidor.
 */
import { AwsClient } from "aws4fetch";

export const LINK_SECONDS = 120;

function config() {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_ENDPOINT } = process.env;
  // R2_ENDPOINT é só para o teste local, com um serviço falso no lugar do R2.
  const endpoint = R2_ENDPOINT || (R2_ACCOUNT_ID && `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`);
  if (!endpoint || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) return null;
  const client = new AwsClient({
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
    service: "s3",
    region: "auto",
    retries: 2,
  });
  return { client, bucket: `${endpoint}/${R2_BUCKET}` };
}

export const storageReady = () => config() !== null;

function storage() {
  const found = config();
  if (!found) throw new Error("R2 não configurado");
  return found;
}

async function request(key: string, init: RequestInit) {
  const { client, bucket } = storage();
  const response = await client.fetch(`${bucket}/${key}`, init);
  // O corpo do erro pode citar a chave do arquivo; basta o status.
  if (!response.ok) throw new Error(`R2 ${init.method} ${response.status}`);
  return response;
}

export const putFile = (key: string, body: Uint8Array<ArrayBuffer>, contentType: string) =>
  request(key, { method: "PUT", body, headers: { "Content-Type": contentType } });

export const getFile = (key: string) => request(key, { method: "GET" });

export const removeFile = (key: string) => request(key, { method: "DELETE" });

export async function signedUrl(key: string) {
  const { client, bucket } = storage();
  const signed = await client.sign(`${bucket}/${key}?X-Amz-Expires=${LINK_SECONDS}`, { aws: { signQuery: true } });
  return signed.url;
}
