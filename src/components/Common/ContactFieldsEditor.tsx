import React from 'react';
import { MapPin, Phone, Plus, Trash2 } from 'lucide-react';
import { EnderecoInput, TelefoneInput } from '../../store/databaseOperations';

interface ContactFieldsEditorProps {
  enderecos: EnderecoInput[];
  telefones: TelefoneInput[];
  onChangeEnderecos: (next: EnderecoInput[]) => void;
  onChangeTelefones: (next: TelefoneInput[]) => void;
}

export const EMPTY_ADDRESS: EnderecoInput = {
  logradouro: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: 'Garanhuns',
  estado: 'PE',
  cep: '',
};

export const ContactFieldsEditor: React.FC<ContactFieldsEditorProps> = ({
  enderecos,
  telefones,
  onChangeEnderecos,
  onChangeTelefones,
}) => {
  const updateAddress = (idx: number, field: keyof EnderecoInput, value: string) => {
    const next = enderecos.map((item, i) => (i === idx ? { ...item, [field]: value } : item));
    onChangeEnderecos(next);
  };

  const addAddress = () => {
    onChangeEnderecos([...enderecos, { ...EMPTY_ADDRESS }]);
  };

  const removeAddress = (idx: number) => {
    if (enderecos.length <= 1) return;
    onChangeEnderecos(enderecos.filter((_, i) => i !== idx));
  };

  const updatePhone = (idx: number, value: string) => {
    onChangeTelefones(
      telefones.map((item, i) => (i === idx ? { ...item, numeroTelefone: value } : item))
    );
  };

  const addPhone = () => {
    onChangeTelefones([...telefones, { numeroTelefone: '' }]);
  };

  const removePhone = (idx: number) => {
    if (telefones.length <= 1) return;
    onChangeTelefones(telefones.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-5">
      {/* Telefones */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-1.5 text-sm font-medium text-ink">
            <Phone className="h-4 w-4 text-ok" />
            Telefones de Contato *
          </label>
          <button
            type="button"
            onClick={addPhone}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-ok hover:bg-surface"
          >
            <Plus className="h-3.5 w-3.5" />
            Adicionar Telefone
          </button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {telefones.map((tel, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={tel.numeroTelefone}
                onChange={(e) => updatePhone(idx, e.target.value)}
                placeholder="87999990000 (DDD + número)"
                className="w-full rounded-lg border border-line-2 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
              {telefones.length > 1 && (
                <button
                  type="button"
                  onClick={() => removePhone(idx)}
                  className="rounded-lg p-2 text-ink-4 hover:bg-bad/10 hover:text-bad"
                  title="Remover telefone"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Endereços */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-1.5 text-sm font-medium text-ink">
            <MapPin className="h-4 w-4 text-ok" />
            Endereços *
          </label>
          <button
            type="button"
            onClick={addAddress}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-ok hover:bg-surface"
          >
            <Plus className="h-3.5 w-3.5" />
            Adicionar Endereço
          </button>
        </div>
        {enderecos.map((end, idx) => (
          <div
            key={idx}
            className="space-y-2.5 rounded-xl border border-line-2 bg-surface p-3.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-3">
                Endereço {idx + 1}
              </span>
              {enderecos.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeAddress(idx)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-bad hover:underline"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remover
                </button>
              )}
            </div>
            <div className="grid gap-2.5 sm:grid-cols-4">
              <div className="sm:col-span-3">
                <input
                  type="text"
                  value={end.logradouro}
                  onChange={(e) => updateAddress(idx, 'logradouro', e.target.value)}
                  placeholder="Logradouro (Rua, Av...)"
                  className="w-full rounded-lg border border-line-2 bg-surface px-3 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <input
                  type="text"
                  value={end.numero}
                  onChange={(e) => updateAddress(idx, 'numero', e.target.value)}
                  placeholder="Número"
                  className="w-full rounded-lg border border-line-2 bg-surface px-3 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <input
                  type="text"
                  value={end.bairro}
                  onChange={(e) => updateAddress(idx, 'bairro', e.target.value)}
                  placeholder="Bairro"
                  className="w-full rounded-lg border border-line-2 bg-surface px-3 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <input
                  type="text"
                  value={end.complemento ?? ''}
                  onChange={(e) => updateAddress(idx, 'complemento', e.target.value)}
                  placeholder="Complemento (opcional)"
                  className="w-full rounded-lg border border-line-2 bg-surface px-3 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <input
                  type="text"
                  value={end.cidade}
                  onChange={(e) => updateAddress(idx, 'cidade', e.target.value)}
                  placeholder="Cidade"
                  className="w-full rounded-lg border border-line-2 bg-surface px-3 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <input
                  type="text"
                  maxLength={2}
                  value={end.estado}
                  onChange={(e) => updateAddress(idx, 'estado', e.target.value)}
                  placeholder="UF"
                  className="w-full rounded-lg border border-line-2 bg-surface px-3 py-1.5 text-sm uppercase focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <input
                  type="text"
                  value={end.cep}
                  onChange={(e) => updateAddress(idx, 'cep', e.target.value)}
                  placeholder="CEP (8 dígitos)"
                  className="w-full rounded-lg border border-line-2 bg-surface px-3 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
