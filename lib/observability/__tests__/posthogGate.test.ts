/**
 * @jest-environment node
 */
import { posthogMode } from "../posthog-gate";

const HOST = "medical-notes.felippefernandes.com";
const production = { key: "phc_x", appEnv: "production", vercelEnv: "production" };
const preview = { key: "phc_x", vercelEnv: "preview" };

describe("portão do PostHog", () => {
  it("envia em produção comprovada", () => {
    expect(posthogMode(production, HOST)).toEqual({ ambiente: "production", teste: false });
    expect(posthogMode(production, `${HOST}:443`)).toEqual({ ambiente: "production", teste: false });
  });

  it("não envia em Preview sem o interruptor, nem local", () => {
    expect(posthogMode(preview, "medical-git-develop.vercel.app")).toBeNull();
    expect(posthogMode({ key: "phc_x" }, "localhost")).toBeNull();
    // O domínio certo sem a variável também não basta.
    expect(posthogMode({ key: "phc_x", vercelEnv: "production" }, HOST)).toBeNull();
  });

  it("com o interruptor, o Preview envia como teste", () => {
    expect(posthogMode({ ...preview, teste: "1" }, "qualquer.vercel.app")).toEqual({ ambiente: "preview", teste: true });
  });

  it.each(["medical-annotations.vercel.app", "localhost", "outro.exemplo.com", `${HOST}.mal.com`, "", null])(
    "fora da lista (%s) não envia, mesmo com APP_ENV=production ou o interruptor",
    (host) => {
      expect(posthogMode(production, host)).toBeNull();
      expect(posthogMode({ ...production, teste: "1" }, host)).toBeNull();
    }
  );

  it("o interruptor não vale num deploy de produção", () => {
    expect(posthogMode({ key: "phc_x", vercelEnv: "production", teste: "1" }, HOST)).toBeNull();
  });

  it("sem chave não faz nada", () => {
    expect(posthogMode({ ...production, key: "" }, HOST)).toBeNull();
  });
});
