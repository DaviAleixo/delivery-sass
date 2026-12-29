import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Users,
  UserPlus,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  Shield,
  Edit2,
  Trash2,
  X,
  Save,
  Copy,
  Check,
} from "lucide-react";
import { ALL_ADMIN_SCREENS, ROLE_PERMISSION_PRESETS } from "./settingsConstants";
import { toast } from "sonner";

export default function AdminUsersTab({
  storeCode = "1",
  _storeSlug = "vruum-burguer",
  adminUsers,
  handleOpenAddUser,
  handleOpenEditUser,
  handleDeleteUser,
  isUserModalOpen,
  setIsUserModalOpen,
  editingUserId,
  userFormData,
  setUserFormData,
  showPassword,
  setShowPassword,
  isSavingUser,
  handleSaveUser,
  handleSelectAllScreens,
  handleDeselectAllScreens,
  toggleScreenPermission,
}) {
  const [copiedCode, setCopiedCode] = React.useState(false);

  const displayCode = String(storeCode || "1");

  const handleCopyStoreCode = () => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(displayCode);
      setCopiedCode(true);
      toast.success("Código da loja copiado com sucesso!");
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner de Identificação da Loja para Login */}
      <div className="p-4 rounded-xl bg-white border border-stone-200 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-stone-900 text-white flex items-center justify-center font-mono font-bold text-sm shrink-0">
            #{displayCode}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">Código da Loja</span>
              <span className="bg-stone-100 text-stone-700 px-1.5 py-0.2 rounded text-[10px] font-semibold border border-stone-200">Login</span>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="font-mono text-lg font-bold text-stone-900 select-all">
                {displayCode}
              </span>
              <span className="text-xs text-stone-500">
                (Informe este código no campo <i>Código da Loja</i> na tela de login)
              </span>
            </div>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleCopyStoreCode}
          className="text-xs font-semibold text-stone-700 border-stone-300 hover:bg-stone-100 shrink-0 self-start sm:self-auto cursor-pointer h-8 rounded-lg"
        >
          {copiedCode ? <Check className="w-3.5 h-3.5 mr-1 text-emerald-700" /> : <Copy className="w-3.5 h-3.5 mr-1 text-stone-500" />}
          <span>{copiedCode ? "Copiado!" : `Copiar Código #${displayCode}`}</span>
        </Button>
      </div>

      <Card className="border border-stone-200 rounded-xl shadow-2xs bg-white">
        <CardHeader className="border-b border-stone-100 pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold text-stone-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-stone-700" />
                <span>Usuários & Acessos do Painel</span>
              </CardTitle>
              <p className="text-xs text-stone-500 mt-0.5">
                Gerencie quem pode acessar o painel e defina permissões específicas para cada colaborador.
              </p>
            </div>
            <Button
              type="button"
              onClick={handleOpenAddUser}
              className="bg-stone-900 hover:bg-black text-white font-semibold text-xs h-9 px-3.5 rounded-lg flex items-center gap-1.5 shadow-2xs self-start sm:self-auto cursor-pointer transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              <span>Novo Usuário</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="pt-4">
          <div className="border border-stone-200/80 rounded-xl overflow-hidden bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-stone-50/70 text-stone-500 border-b border-stone-200/80 font-semibold uppercase text-[10px]">
                    <th className="py-2.5 px-4">Usuário</th>
                    <th className="py-2.5 px-4">Cargo</th>
                    <th className="py-2.5 px-4">Permissões</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {adminUsers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-stone-400">
                        Nenhum usuário cadastrado.
                      </td>
                    </tr>
                  ) : (
                    adminUsers.map((user) => {
                      const userPerms = Array.isArray(user.permissions)
                        ? user.permissions
                        : typeof user.permissions === "string"
                        ? JSON.parse(user.permissions || '["*"]')
                        : ["*"];
                      const isAll = userPerms.includes("*");

                      return (
                        <tr key={user.id} className="hover:bg-stone-50/80 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-stone-900 text-amber-400 font-black text-xs flex items-center justify-center uppercase shadow-xs">
                                {(user.username || "A").slice(0, 2)}
                              </div>
                              <div>
                                <span className="font-bold text-stone-900 block">
                                  {user.username}
                                </span>
                                <span className="text-[11px] text-stone-400 flex items-center gap-1 font-mono mt-0.5">
                                  <Lock className="w-3 h-3 text-stone-400" /> Senha protegida (••••••••)
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                user.role === "admin"
                                  ? "bg-purple-100 text-purple-800 border border-purple-200"
                                  : user.role === "garcom_chefe"
                                  ? "bg-amber-100 text-amber-900 border border-amber-200"
                                  : user.role === "garcom"
                                  ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                                  : "bg-blue-100 text-blue-800 border border-blue-200"
                              }`}
                            >
                              {user.role === "admin"
                                ? "Administrador"
                                : user.role === "garcom_chefe"
                                ? "Garçom Chefe"
                                : user.role === "garcom"
                                ? "Garçom"
                                : "Funcionário"}
                            </span>
                          </td>

                          <td className="py-3.5 px-4">
                            {isAll ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                                Acesso Total (Todas as Telas)
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-200"
                                title={userPerms.join(", ")}
                              >
                                <Shield className="w-3.5 h-3.5 text-amber-600" />
                                {userPerms.length}{" "}
                                {userPerms.length === 1 ? "Tela Permitida" : "Telas Permitidas"}
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                user.active !== false
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-stone-100 text-stone-600"
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  user.active !== false ? "bg-emerald-500" : "bg-stone-400"
                                }`}
                              />
                              {user.active !== false ? "Ativo" : "Inativo"}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleOpenEditUser(user)}
                                className="h-8 px-2.5 text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg text-xs font-bold flex items-center gap-1"
                              >
                                <Edit2 className="w-3.5 h-3.5 text-blue-600" />
                                Editar
                              </Button>

                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDeleteUser(user)}
                                disabled={adminUsers.length <= 1}
                                className="h-8 px-2 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg text-xs"
                                title="Excluir Usuário"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Modal de Adicionar / Editar Usuário */}
      {isUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl border border-stone-200 p-6 w-full max-w-lg shadow-2xl space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3 sticky top-0 bg-white z-10">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-stone-900">
                    {editingUserId ? "Editar Usuário e Permissões" : "Novo Usuário do Painel"}
                  </h3>
                  <p className="text-xs text-stone-500">
                    {editingUserId
                      ? "Altere credenciais e configure quais telas ele pode acessar."
                      : "Cadastre login, senha e escolha as permissões de acesso."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsUserModalOpen(false)}
                className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Login */}
              <div>
                <Label htmlFor="modal_username" className="text-xs font-bold text-stone-700">
                  Nome de Usuário (Login) <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="modal_username"
                  value={userFormData.username}
                  onChange={(e) =>
                    setUserFormData({ ...userFormData, username: e.target.value })
                  }
                  placeholder="Ex: davi, joao, caixa1, gerente"
                  className="mt-1 rounded-xl text-sm"
                />
              </div>

              {/* Senha */}
              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="modal_password" className="text-xs font-bold text-stone-700">
                    {editingUserId ? "Nova Senha (Opcional)" : "Senha de Acesso"}{" "}
                    {!editingUserId && <span className="text-red-500">*</span>}
                  </Label>
                  {editingUserId && (
                    <span className="text-[10px] text-stone-400">Em branco = não altera</span>
                  )}
                </div>
                <div className="relative mt-1">
                  <Input
                    id="modal_password"
                    name="new_admin_password"
                    autoComplete="new-password"
                    type={showPassword ? "text" : "password"}
                    value={userFormData.password}
                    onChange={(e) =>
                      setUserFormData({ ...userFormData, password: e.target.value })
                    }
                    placeholder={
                      editingUserId ? "Digite apenas para alterar a senha" : "Digite a senha"
                    }
                    className="pr-10 rounded-xl text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 p-0.5"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Cargo */}
              <div>
                <Label htmlFor="modal_role" className="text-xs font-bold text-stone-700">
                  Cargo
                </Label>
                <select
                  id="modal_role"
                  value={userFormData.role}
                  onChange={(e) => {
                    const nextRole = e.target.value;
                    if (nextRole === "garcom") {
                      setUserFormData({
                        ...userFormData,
                        role: nextRole,
                        access_type: "custom",
                        permissions: ["Waiter"],
                      });
                    } else if (nextRole === "garcom_chefe") {
                      setUserFormData({
                        ...userFormData,
                        role: nextRole,
                        access_type: "custom",
                        permissions: ["Waiter", "WaiterManageTables", "WaiterTeamReports"],
                      });
                    } else if (nextRole === "admin") {
                      setUserFormData({
                        ...userFormData,
                        role: nextRole,
                        access_type: "all",
                        permissions: ALL_ADMIN_SCREENS.map((s) => s.key),
                      });
                    } else {
                      setUserFormData({
                        ...userFormData,
                        role: nextRole,
                        permissions:
                          userFormData.role === "garcom" || userFormData.role === "garcom_chefe"
                            ? []
                            : userFormData.permissions,
                      });
                    }
                  }}
                  className="mt-1 w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-800 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                >
                  <option value="admin">Administrador (Adm)</option>
                  <option value="garcom">Garçom (App Mobile)</option>
                  <option value="garcom_chefe">Garçom Chefe (Líder de Salão)</option>
                  <option value="funcionario">Funcionário</option>
                </select>
              </div>

              {/* Permissões */}
              {userFormData.role === "garcom" ? (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>App Exclusivo do Garçom (/:slug/garcom)</span>
                  </div>
                  <p className="text-[11px] text-emerald-800 leading-relaxed">
                    Este usuário terá acesso somente ao aplicativo mobile do garçom (abrir mesas e lançar pedidos), sem acesso ao painel administrativo ou financeiro.
                  </p>
                </div>
              ) : userFormData.role === "garcom_chefe" ? (
                <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                    <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>App do Garçom Chefe (/:slug/garcom)</span>
                  </div>
                  <p className="text-[11px] text-amber-900 leading-relaxed">
                    Além das funções de garçom, escolha o que este Garçom Chefe pode acessar no aplicativo:
                  </p>
                  <div className="space-y-2 pt-1">
                    {[
                      {
                        key: "WaiterManageTables",
                        label: "Gerenciar Mesas",
                        desc: "Criar novas mesas e remover mesas livres direto pelo app.",
                      },
                      {
                        key: "WaiterTeamReports",
                        label: "Relatório ao Vivo da Equipe",
                        desc: "Ver vendas, mesas atendidas e 10% de outros garçons no turno.",
                      },
                    ].map((perm) => {
                      const isChecked = (userFormData.permissions || []).includes(perm.key);
                      return (
                        <label
                          key={perm.key}
                          className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                            isChecked
                              ? "bg-white border-amber-300 shadow-2xs"
                              : "bg-amber-50/40 border-amber-200/70 opacity-80"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleScreenPermission(perm.key)}
                            className="mt-0.5 rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-stone-900">{perm.label}</p>
                            <p className="text-[11px] text-stone-600 leading-snug">{perm.desc}</p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : (
              <div className="pt-2 border-t border-stone-200">
                <Label className="text-xs font-bold text-stone-900 block mb-2">
                  Permissões de Telas do Painel
                </Label>

                <div className="grid grid-cols-2 gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() =>
                      setUserFormData({
                        ...userFormData,
                        access_type: "all",
                        permissions: ALL_ADMIN_SCREENS.map((s) => s.key),
                      })
                    }
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      userFormData.access_type === "all"
                        ? "bg-purple-50 border-purple-500 text-purple-950 font-bold shadow-2xs"
                        : "bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs">
                      <ShieldCheck className="w-4 h-4 text-purple-600" />
                      <span>Acesso Total</span>
                    </div>
                    <span className="text-[11px] text-stone-500 font-normal block mt-1">
                      Todas as telas liberadas
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setUserFormData({
                        ...userFormData,
                        access_type: "custom",
                      })
                    }
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      userFormData.access_type === "custom"
                        ? "bg-purple-50 border-purple-500 text-purple-950 font-bold shadow-2xs"
                        : "bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs">
                      <Shield className="w-4 h-4 text-amber-600" />
                      <span>Personalizado</span>
                    </div>
                    <span className="text-[11px] text-stone-500 font-normal block mt-1">
                      Escolher telas uma por uma
                    </span>
                  </button>
                </div>

                {userFormData.access_type === "custom" && (
                  <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200 space-y-2.5 animate-in fade-in">
                    <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-stone-200">
                      <span className="text-[11px] text-stone-500 font-bold mr-1">
                        Perfis prontos:
                      </span>
                      {ROLE_PERMISSION_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            setUserFormData((prev) => ({
                              ...prev,
                              role: preset.role,
                              permissions: [...preset.permissions],
                            }))
                          }
                          className="px-2 py-1 rounded-lg bg-white hover:bg-purple-50 border border-stone-200 hover:border-purple-300 text-[11px] font-semibold text-stone-700 cursor-pointer transition-colors"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pb-2 border-b border-stone-200 text-xs">
                      <span className="text-stone-600 font-bold">
                        Selecione as telas permitidas:
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleSelectAllScreens}
                          className="text-[11px] font-bold text-purple-600 hover:underline"
                        >
                          Marcar Todas
                        </button>
                        <span className="text-stone-300">|</span>
                        <button
                          type="button"
                          onClick={handleDeselectAllScreens}
                          className="text-[11px] font-bold text-stone-500 hover:underline"
                        >
                          Desmarcar Todas
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                      {ALL_ADMIN_SCREENS.map((screen) => {
                        const isChecked = userFormData.permissions.includes(screen.key);
                        return (
                          <label
                            key={screen.key}
                            className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition-all text-xs select-none ${
                              isChecked
                                ? "bg-white border-purple-400 font-bold text-stone-900 shadow-2xs"
                                : "bg-stone-100/60 border-stone-200 text-stone-500 hover:bg-stone-100"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleScreenPermission(screen.key)}
                              className="w-4 h-4 accent-purple-600 rounded cursor-pointer"
                            />
                            <span>{screen.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
              )}

              {/* Status Ativo */}
              <div className="flex items-center justify-between p-3 bg-stone-50 rounded-2xl border border-stone-200/80">
                <div>
                  <span className="text-xs font-bold text-stone-800 block">Usuário Ativo</span>
                  <span className="text-[11px] text-stone-500 block">
                    Permite que este usuário faça login no painel
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={userFormData.active}
                  onChange={(e) =>
                    setUserFormData({ ...userFormData, active: e.target.checked })
                  }
                  className="w-5 h-5 accent-purple-600 rounded cursor-pointer"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100 sticky bottom-0 bg-white z-10">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsUserModalOpen(false)}
                className="rounded-xl text-xs"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={handleSaveUser}
                disabled={isSavingUser}
                className="bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
              >
                {isSavingUser ? (
                  <>
                    <div className="animate-spin rounded-full h-3.5 w-3.5 border-b-2 border-white" />
                    Salvando...
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    {editingUserId ? "Salvar Alterações" : "Criar Usuário"}
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
