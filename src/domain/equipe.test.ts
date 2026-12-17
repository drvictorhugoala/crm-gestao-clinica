import { describe, expect, it } from "vitest";
import {
  podeConvidarMais,
  podeMudarPerfil,
  podeSuspender,
  situacaoAoReativar,
  validarConvite,
  validarSenha,
} from "./equipe";
import type { MembroEquipe } from "./tipos";

const m = (id: string, role: MembroEquipe["role"], status: MembroEquipe["status"] = "ativo"): MembroEquipe => ({
  id, organization_id: "o", full_name: id, email: `${id}@exemplo.test`, role, status, doctor_id: null,
});
const gestor = m("gestor", "gestor");
const recepcao = m("recepcao", "recepcao");
const equipe = [gestor, recepcao];

describe("convite", () => {
  const medicos = [{ id: "d1" }];
  it("aceita convite completo", () => {
    expect(validarConvite({ nome: "Ana Fictícia", email: "ana@exemplo.test", perfil: "recepcao", medicoId: null }, equipe, medicos)).toEqual([]);
  });
  it("recusa e-mail repetido, sem diferença de maiúsculas", () => {
    expect(validarConvite({ nome: "X Y", email: " RECEPCAO@exemplo.test ", perfil: "recepcao", medicoId: null }, equipe, medicos)).toContain("Esse e-mail já está na equipe.");
  });
  it("recusa perfil inventado e médico sem cadastro de médico", () => {
    expect(validarConvite({ nome: "X Y", email: "x@exemplo.test", perfil: "admin", medicoId: null }, equipe, medicos)).toContain("Escolha o perfil.");
    expect(validarConvite({ nome: "X Y", email: "x@exemplo.test", perfil: "medico", medicoId: "outro" }, equipe, medicos)).toHaveLength(1);
  });
  it("limite de 20 convites por hora", () => {
    expect(podeConvidarMais(19)).toBe(true);
    expect(podeConvidarMais(20)).toBe(false);
  });
});

describe("suspender e mudar perfil", () => {
  it("gestor suspende a recepção", () => {
    expect(podeSuspender(gestor, recepcao, equipe)).toBeNull();
  });
  it("ninguém suspende a si mesmo nem o último gestor ativo", () => {
    expect(podeSuspender(gestor, gestor, equipe)).not.toBeNull();
    const outroGestor = m("g2", "gestor");
    expect(podeSuspender(outroGestor, gestor, equipe)).toBe("A clínica precisa de pelo menos um gestor ativo.");
    expect(podeSuspender(outroGestor, gestor, [...equipe, outroGestor])).toBeNull();
  });
  it("não muda o próprio perfil nem tira o último gestor", () => {
    expect(podeMudarPerfil(gestor, gestor, "recepcao", equipe)).not.toBeNull();
    expect(podeMudarPerfil(gestor, recepcao, "medico", equipe)).toBeNull();
    expect(podeMudarPerfil(gestor, recepcao, "dono", equipe)).toBe("Perfil inválido.");
  });
  it("reativar volta para ativo só se a pessoa já entrou", () => {
    expect(situacaoAoReativar(true)).toBe("ativo");
    expect(situacaoAoReativar(false)).toBe("convidado");
  });
});

describe("senha", () => {
  it("exige tamanho mínimo e confirmação igual", () => {
    expect(validarSenha("curta", "curta")).not.toBeNull();
    expect(validarSenha("senha-ficticia-longa", "outra-senha-longa")).toBe("As duas senhas não são iguais.");
    expect(validarSenha("senha-ficticia-longa", "senha-ficticia-longa")).toBeNull();
  });
});
