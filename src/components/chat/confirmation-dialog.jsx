import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Combobox, ComboboxInput, ComboboxContent, ComboboxList, ComboboxItem, ComboboxEmpty } from '@/components/ui/combobox'
import { Badge } from '@/components/ui/badge'
import { DEFAULT_CATEGORIES } from '@/lib/constants'
import { useSettingsStore } from '@/stores/settings-store'

const items = [
  { label: 'Gider', value: 'gider' },
  { label: 'Gelir', value: 'gelir' }
]

export default function ConfirmationDialog({ data, open, onConfirm, onCancel, onEdit }) {
  const [editData, setEditData] = useState(data)
  const customCategories = useSettingsStore((s) => s.categories)

  useEffect(() => {
    if (data) setEditData(data)
  }, [data])

  if (!editData) return null

  const defaultCats = editData.type === 'gelir' ? DEFAULT_CATEGORIES.income : DEFAULT_CATEGORIES.expense
  const extraCats = (customCategories?.[editData.type === 'gelir' ? 'income' : 'expense'] || []).map((c) => ({ label: c.label, value: c.label }))
  const catItems = [...defaultCats.map((c) => ({ label: c.label, value: c.label })), ...extraCats]

  const isExpense = editData.type === 'gider'

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel?.() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Badge variant={isExpense ? 'secondary' : 'default'}>
              {isExpense ? 'Gider' : 'Gelir'}
            </Badge>
            {editData.amount?.toLocaleString('tr-TR')} TL
          </DialogTitle>
          <DialogDescription>
            AI harcamanı aşağıdaki gibi algıladı. Onaylıyor musun?
          </DialogDescription>
        </DialogHeader>

        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="edit-type">Tür</FieldLabel>
            <Select
              items={items}
              value={editData.type}
              onValueChange={(v) => {
                setEditData((prev) => ({
                  ...prev,
                  type: v,
                  category: v === 'gelir' ? DEFAULT_CATEGORIES.income[0].label : DEFAULT_CATEGORIES.expense[0].label
                }))
                onEdit?.({ ...editData, type: v })
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {items.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor="edit-amount">Tutar (TL)</FieldLabel>
            <Input
              id="edit-amount"
              type="number"
              min="0"
              value={editData.amount}
              onChange={(e) => setEditData((prev) => ({ ...prev, amount: Number(e.target.value) }))}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="edit-category">Kategori</FieldLabel>
            <Combobox
              items={catItems}
              value={editData.category}
              onValueChange={(v) => setEditData((prev) => ({ ...prev, category: v }))}
            >
              <ComboboxInput placeholder="Kategori seç veya ara..." />
              <ComboboxContent>
                <ComboboxList>
                  {catItems.map((item) => (
                    <ComboboxItem key={item.value} value={item.value}>
                      {item.label}
                    </ComboboxItem>
                  ))}
                  <ComboboxEmpty>Kategori bulunamadı</ComboboxEmpty>
                </ComboboxList>
              </ComboboxContent>
            </Combobox>
          </Field>

          <Field>
            <FieldLabel htmlFor="edit-title">Başlık</FieldLabel>
            <Input
              id="edit-title"
              value={editData.title}
              onChange={(e) => setEditData((prev) => ({ ...prev, title: e.target.value }))}
            />
          </Field>
        </FieldGroup>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel}>İptal</Button>
          <Button onClick={() => onConfirm(editData)}>Onayla</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
