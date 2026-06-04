import { useEffect, useState } from 'react'
import { useSettingsStore } from '@/stores/settings-store'
import {
  BotIcon,
  DownloadIcon,
  PlusIcon,
  UploadIcon,
  XIcon
} from 'lucide-react'
import { toast } from 'sonner'

import { DEFAULT_CATEGORIES } from '@/lib/constants'
import db from '@/lib/db'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupInput } from '@/components/ui/input-group'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

const modelItems = [
  {
    label: 'Google Gemini 2.5 Flash Lite',
    value: 'google/gemini-2.5-flash-lite'
  },
  {
    label: 'Google Gemini 3.1 Flash Lite',
    value: 'google/gemini-3.1-flash-lite'
  },
  {
    label: 'DeepSeek V4 Pro',
    value: 'deepseek/deepseek-v4-pro'
  },
  {
    label: 'xAI Grok 4.3',
    value: 'x-ai/grok-4.3'
  }
]

export default function SettingsPage() {
  const {
    username,
    setUsername,
    monthlyBudget,
    setMonthlyBudget,
    apiKey,
    setApiKey,
    aiBaseUrl,
    setAiBaseUrl,
    aiModel,
    setAiModel,
    categories: customCategories,
    updateSettings,
    loaded
  } = useSettingsStore()
  const [nameDraft, setNameDraft] = useState('')
  const [budgetDraft, setBudgetDraft] = useState('')
  const [keyDraft, setKeyDraft] = useState('')
  const [baseUrlDraft, setBaseUrlDraft] = useState('')
  const [modelDraft, setModelDraft] = useState('')
  const [newCatLabel, setNewCatLabel] = useState('')
  const [newCatType, setNewCatType] = useState('gider')

  useEffect(() => {
    if (loaded) {
      setNameDraft(username)
      setBudgetDraft(String(monthlyBudget))
      setKeyDraft(apiKey)
      setBaseUrlDraft(aiBaseUrl)
      setModelDraft(aiModel)
    }
  }, [loaded])

  const handleSaveName = async () => {
    if (!nameDraft.trim()) return
    await setUsername(nameDraft.trim())
    toast.success('İsim kaydedildi.')
  }

  const handleSaveBudget = async () => {
    const amount = Number(budgetDraft)
    if (isNaN(amount) || amount < 0) return
    await setMonthlyBudget(amount)
    toast.success('Bütçe limiti kaydedildi.')
  }

  const handleExport = async () => {
    const transactions = await db.transactions.toArray()
    const sessions = await db.sessions.toArray()
    const settings = await db.settings.toArray()
    const data = {
      transactions,
      sessions,
      settings,
      exportDate: new Date().toISOString()
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json'
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `parapin-yedek-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Veriler dışa aktarıldı.')
  }

  const allCategories = {
    expense: [
      ...DEFAULT_CATEGORIES.expense,
      ...(customCategories?.expense || []).map((c) => ({
        ...c,
        isCustom: true
      }))
    ],
    income: [
      ...DEFAULT_CATEGORIES.income,
      ...(customCategories?.income || []).map((c) => ({ ...c, isCustom: true }))
    ]
  }

  const handleAddCategory = async () => {
    const label = newCatLabel.trim()
    if (!label) return
    const id = `custom-${crypto.randomUUID().slice(0, 8)}`
    const typeKey = newCatType === 'gelir' ? 'income' : 'expense'
    const updated = {
      ...customCategories,
      [typeKey]: [...(customCategories?.[typeKey] || []), { id, label }]
    }
    await updateSettings({ categories: updated })
    setNewCatLabel('')
    toast.success('Kategori eklendi')
  }

  const handleRemoveCategory = async (type, id) => {
    const updated = {
      ...customCategories,
      [type]: (customCategories?.[type] || []).filter((c) => c.id !== id)
    }
    await updateSettings({ categories: updated })
    toast.success('Kategori kaldırıldı')
  }

  const handleSaveAi = async () => {
    await setApiKey(keyDraft.trim())
    await setAiBaseUrl(baseUrlDraft.trim())
    await setAiModel(modelDraft)
    toast.success('AI ayarları kaydedildi.')
  }

  const handleImport = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json'
    input.onchange = async (e) => {
      const file = e.target.files?.[0]
      if (!file) return
      try {
        const text = await file.text()
        const data = JSON.parse(text)
        if (data.transactions) await db.transactions.clear()
        if (data.sessions) await db.sessions.clear()
        if (data.settings) await db.settings.clear()
        if (data.transactions?.length)
          await db.transactions.bulkAdd(data.transactions)
        if (data.sessions?.length) await db.sessions.bulkAdd(data.sessions)
        if (data.settings?.length) await db.settings.bulkAdd(data.settings)
        toast.success(`İçe aktarma tamamlandı.`)
        window.location.reload()
      } catch {
        toast.error('Dosya okunamadı. Geçerli bir yedek dosyası seç.')
      }
    }
    input.click()
  }

  return (
    <div className="mx-auto max-w-2xl py-6">
      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">Genel</TabsTrigger>
          <TabsTrigger value="budget">Bütçe</TabsTrigger>
          <TabsTrigger value="ai">AI</TabsTrigger>
          <TabsTrigger value="categories">Kategoriler</TabsTrigger>
          <TabsTrigger value="data">Veri</TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="mt-6">
          <FieldSet>
            <FieldLegend variant="label">Profil</FieldLegend>
            <FieldDescription>
              Uygulama içinde görünecek ismin.
            </FieldDescription>
            <FieldGroup className="mt-4 gap-3">
              <Field>
                <FieldLabel htmlFor="name">İsmin</FieldLabel>
                <InputGroup>
                  <InputGroupInput
                    id="name"
                    placeholder="Adını gir"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                  />
                </InputGroup>
              </Field>
              <div className="flex justify-end">
                <Button
                  onClick={handleSaveName}
                  disabled={!nameDraft.trim() || nameDraft === username}
                >
                  Kaydet
                </Button>
              </div>
            </FieldGroup>
          </FieldSet>
        </TabsContent>

        <TabsContent value="budget" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Aylık Bütçe Limiti</CardTitle>
              <CardDescription>
                Bir ayda harcamak istediğin maksimum tutarı belirle.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="budget">
                    Aylık bütçe limiti (TL)
                  </FieldLabel>
                  <Input
                    id="budget"
                    type="number"
                    min="0"
                    placeholder="0"
                    value={budgetDraft}
                    onChange={(e) => setBudgetDraft(e.target.value)}
                  />
                </Field>
                <div className="flex justify-end">
                  <Button
                    onClick={handleSaveBudget}
                    disabled={
                      !budgetDraft || Number(budgetDraft) === monthlyBudget
                    }
                  >
                    Kaydet
                  </Button>
                </div>
              </FieldGroup>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ai" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Yapay Zeka Ayarları</CardTitle>
              <CardDescription>
                AI, harcama metnini otomatik ayrıştırmak için kullanılır. API
                anahtarı girilmezse temel kelime eşleştirme yöntemi çalışır.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="api-key">API Anahtarı</FieldLabel>
                  <Input
                    id="api-key"
                    type="password"
                    placeholder={
                      aiBaseUrl.includes('openrouter')
                        ? 'sk-or-v1-...'
                        : 'sk-...'
                    }
                    value={keyDraft}
                    onChange={(e) => setKeyDraft(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="base-url">API Base URL</FieldLabel>
                  <Input
                    id="base-url"
                    type="url"
                    placeholder="https://openrouter.ai/api/v1"
                    value={baseUrlDraft}
                    onChange={(e) => setBaseUrlDraft(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="ai-model">Model</FieldLabel>
                  <Select
                    items={modelItems}
                    value={modelDraft}
                    onValueChange={(v) => setModelDraft(v)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {modelItems.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
                <div className="flex justify-end">
                  <Button
                    onClick={handleSaveAi}
                    disabled={
                      keyDraft === apiKey &&
                      baseUrlDraft === aiBaseUrl &&
                      modelDraft === aiModel
                    }
                  >
                    Kaydet
                  </Button>
                </div>
              </FieldGroup>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="categories" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Kategoriler</CardTitle>
              <CardDescription>
                Varsayılan ve özel kategorilerini yönet.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldSet>
                <FieldLegend variant="label">Gider Kategorileri</FieldLegend>
                <div className="flex flex-wrap items-center gap-2">
                  {allCategories.expense.map((cat) => (
                    <Badge
                      key={cat.id}
                      variant={cat.isCustom ? 'outline' : 'secondary'}
                    >
                      {cat.label}
                      {cat.isCustom && (
                        <button
                          onClick={() =>
                            handleRemoveCategory('expense', cat.id)
                          }
                          className="ml-1 opacity-50 hover:opacity-100"
                        >
                          <XIcon className="size-3" />
                        </button>
                      )}
                    </Badge>
                  ))}
                </div>
              </FieldSet>
              <Separator className="my-4" />
              <FieldSet>
                <FieldLegend variant="label">Gelir Kategorileri</FieldLegend>
                <div className="flex flex-wrap items-center gap-2">
                  {allCategories.income.map((cat) => (
                    <Badge
                      key={cat.id}
                      variant={cat.isCustom ? 'outline' : 'default'}
                    >
                      {cat.label}
                      {cat.isCustom && (
                        <button
                          onClick={() => handleRemoveCategory('income', cat.id)}
                          className="ml-1 opacity-50 hover:opacity-100"
                        >
                          <XIcon className="size-3" />
                        </button>
                      )}
                    </Badge>
                  ))}
                </div>
              </FieldSet>
              <Separator className="my-4" />
              <FieldSet>
                <FieldLegend variant="label">Özel Kategori Ekle</FieldLegend>
                <FieldGroup orientation="horizontal">
                  <Field>
                    <FieldLabel htmlFor="new-cat-label">
                      Kategori adı
                    </FieldLabel>
                    <Input
                      id="new-cat-label"
                      placeholder="ör. Kira"
                      value={newCatLabel}
                      onChange={(e) => setNewCatLabel(e.target.value)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="new-cat-type">Tür</FieldLabel>
                    <Select
                      items={[
                        { label: 'Gider', value: 'gider' },
                        { label: 'Gelir', value: 'gelir' }
                      ]}
                      value={newCatType}
                      onValueChange={(v) => setNewCatType(v)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="gider">Gider</SelectItem>
                          <SelectItem value="gelir">Gelir</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                  <div className="self-end">
                    <Button
                      onClick={handleAddCategory}
                      disabled={!newCatLabel.trim()}
                    >
                      <PlusIcon data-icon="inline-start" />
                      Ekle
                    </Button>
                  </div>
                </FieldGroup>
              </FieldSet>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="data" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Veri Yedekleme</CardTitle>
              <CardDescription>
                Tüm verilerini dışa aktar veya önceden aldığın bir yedeği geri
                yükle.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <Field orientation="horizontal">
                  <Button onClick={handleExport} variant="outline">
                    <DownloadIcon data-icon="inline-start" />
                    Dışa Aktar
                  </Button>
                  <Button onClick={handleImport} variant="outline">
                    <UploadIcon data-icon="inline-start" />
                    İçe Aktar
                  </Button>
                </Field>
              </FieldGroup>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
