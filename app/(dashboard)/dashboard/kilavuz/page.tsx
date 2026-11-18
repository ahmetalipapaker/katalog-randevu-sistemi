import Link from "next/link";
import {
  Rocket,
  BookOpen,
  Sparkles,
  Users,
  CalendarDays,
  Settings,
  QrCode,
  ArrowRight,
  CircleHelp,
} from "lucide-react";
import { getCurrentBusiness } from "@/lib/data/business";
import { getCatalogLabel, getBookingCtaLabel } from "@/lib/business-categories";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { AdminPlanSwitcher } from "@/components/settings/AdminPlanSwitcher";
import { cn } from "@/lib/utils";

const PLANS = [
  {
    id: "deneme" as const,
    title: "Deneme",
    price: "7 gün ücretsiz",
    features: ["Katalog ve randevu yönetimi", "AI Asistan: günde 5 mesaj"],
  },
  {
    id: "temel" as const,
    title: "Temel",
    price: "500 TL/ay",
    features: ["Katalog ve randevu yönetimi", "AI Asistan: günde 30 mesaj"],
  },
  {
    id: "pro" as const,
    title: "Pro",
    price: "1000 TL/ay",
    features: ["AI Asistan: günde 100 mesaj", "Müşteri AI önerisi (yakında)"],
  },
];

const STEPS = [
  {
    title: "İşletmeni oluştur",
    description: "Ayarlar sayfasından işletme adını ve kategorini seç (örn. Kuaför, Restoran, Diş Kliniği).",
  },
  {
    title: "Kataloğunu doldur",
    description: "Katalog Yönetimi'nden ürün/hizmetlerini, fiyatlarını ve varsa fotoğraflarını ekle.",
  },
  {
    title: "Görünümünü kişiselleştir",
    description: "Ayarlar'dan logo, renk, yazı tipi seç; AI Asistan'a yazarak da içerik düzenletebilirsin.",
  },
  {
    title: "QR kodunu paylaş",
    description: "Genel Bakış'taki QR kodunu indirip işletmene as — müşteri okutunca güncel sayfan açılır.",
  },
];

export default async function GuidePage() {
  const business = await getCurrentBusiness();
  const showStaffCard = !business || business.business_type === "barber";

  const catalogLabel = business ? getCatalogLabel(business) : "Menü/Hizmetler";
  const bookingLabel = business ? getBookingCtaLabel(business) : "Randevu Al / Masa Ayırt";

  const sections = [
    {
      icon: BookOpen,
      title: "Katalog Yönetimi",
      description: `Önce bir kategori oluştur (örn. "İçecekler", "Saç Bakımı"), sonra içine ürün/hizmet ekle: ad, açıklama, fiyat ve istersen bir fotoğraf. Her ürünün yanındaki "Aktif" anahtarını kapatırsan o ürün geçici olarak müşteri sayfasından kaybolur ama silinmez — stok bitince ya da sezonluk bir şeyi geçici kaldırmak için kullan. Yaptığın her değişiklik birkaç saniye içinde müşterinin gördüğü "${catalogLabel}" sayfasına yansır, ayrıca bir şey yapmana gerek yok.`,
    },
    {
      icon: Sparkles,
      title: "AI Asistan",
      description:
        'Kutuya düz Türkçe yaz, o anlayıp öneri hazırlasın: "Cola\'nın fiyatını 120 TL yap", "Açıklamalar yetersiz, geliştir" gibi. Her öneri bir kart olarak çıkar, sen "Uygula" butonuna basmadan hiçbir şey gerçekten değişmez — yanlışsa görmezden gelebilirsin. Tema, logo, çalışma saatleri gibi şeyleri değiştiremez, o konularda seni Ayarlar\'a yönlendirir. Sunucu maliyetini sınırlı tutmak için günde belirli bir mesaj sayısıyla sınırlı; limite ulaşırsan ertesi gün sıfırlanır.',
    },
    ...(showStaffCard
      ? [
          {
            icon: Users,
            title: "Çalışanlar",
            description:
              'Bu bölüm sadece randevu bazlı (hizmet + personel) işletme tipinde görünür. Hiç çalışan eklemezsen her şey eskisi gibi tek bir ortak takvimle çalışır. Bir veya daha fazla çalışan eklersen, müşteri randevu alırken "kimden randevu almak istiyor" diye sorulur ve her çalışanın takvimi birbirinden bağımsız kontrol edilir — yani aynı saatte iki farklı çalışana iki ayrı randevu rahatça girilebilir, çakışma sadece aynı çalışana aynı saat için engellenir.',
          },
        ]
      : []),
    {
      icon: CalendarDays,
      title: "Randevular",
      description: `Müşterilerin aldığı tüm randevu/rezervasyonları tarih bazında burada görürsün. Her randevu için müşteriye özel bir link oluşur; müşteri o linkten randevu saatine 24 saatten fazla varsa kendi kendine iptal edebilir, 24 saatten az kaldıysa sistem iptali engeller (son dakika kaybını önlemek için) — bu durumda senin elindeki "${bookingLabel}" akışından manuel olarak yönetmen gerekir.`,
    },
    {
      icon: Settings,
      title: "Ayarlar",
      description:
        'İşletme adı, kategori (görünen etiket), katalog başlığı ve buton metni, logo/kapak görseli (yükleyip kırpabilirsin), hazır tema şablonları (Sade/Klasik/Canlı/Butik — tek tıkla renk+font+buton şeklini birlikte ayarlar), tek tek tema rengi/arka plan rengi, yazı tipi, buton şekli ve "Hakkımızda"/"Sosyal Medya" bölümlerinin sırası ve görünürlüğü — müşterinin gördüğü sayfanın her detayı burada. Sağdaki önizleme anlık güncellenir, kaydetmeden önce nasıl görüneceğini görürsün.',
    },
    {
      icon: QrCode,
      title: "Müşteri Deneyimi (QR Kod)",
      description:
        'Genel Bakış sayfandaki QR kod kartından kodu indirip bastırabilir ya da doğrudan linki paylaşabilirsin. Müşteri telefonun kamerasıyla okuttuğunda hiçbir uygulama indirmeden, doğrudan tarayıcıda güncel katalog/hizmet sayfan açılır — sen Katalog\'da bir şey değiştirdiğin an müşterinin gördüğü de otomatik güncellenir, QR kodu yeniden basmana gerek kalmaz.',
    },
  ];

  const faqs = [
    {
      q: "Ürün/hizmetimi ekledim ama müşteri sayfasında görünmüyor",
      a: 'Katalog Yönetimi\'nde o ürünün yanındaki "Aktif" anahtarının açık olduğundan emin ol — kapalıysa ürün var ama gizli demektir.',
    },
    {
      q: "AI Asistan \"limite ulaştın\" diyor",
      a: "Paylaşımlı altyapıyı korumak için günlük bir mesaj sınırı var. Limit her gün otomatik sıfırlanır, yarın tekrar kullanabilirsin.",
    },
    {
      q: "Randevu eklerken \"bu saat çakışıyor\" hatası alıyorum",
      a: "Seçtiğin tarih/saat (ve varsa çalışan) için zaten dolu bir randevu var demektir. Farklı bir saat ya da (varsa) farklı bir çalışan seç.",
    },
    {
      q: "Müşteri randevusunu iptal edemediğini söylüyor",
      a: "Randevuya 24 saatten az kaldıysa sistem bilerek online iptali engelliyor (son dakika kaybını önlemek için). Bu durumda randevuyu Randevular sayfasından sen iptal edebilirsin.",
    },
    {
      q: "Logo veya kapak görselim yüklenmiyor",
      a: "Dosya boyutu 2MB'ı geçmemeli ve PNG, JPEG, WEBP veya GIF formatında olmalı. Yükledikten sonra kırpma ekranı otomatik açılır.",
    },
    {
      q: "Değişiklik yaptım, müşteri sayfasında hâlâ eski hali görünüyor",
      a: "Normalde birkaç saniye içinde yansır. Yansımazsa müşterinin tarayıcısı eski sayfayı önbelleğe almış olabilir — sayfayı yenilemesi (F5) genelde yeterli.",
    },
  ];

  return (
    <div className="max-w-3xl space-y-8">
      <PageHeader
        title="Kullanım Kılavuzu"
        description="Paneli nasıl kullanacağını burada adım adım öğren, sonra kendi sayfanı dene."
      />

      <div>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Rocket className="h-4 w-4" /> İlk kurulum
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {STEPS.map((step, i) => (
            <div key={step.title} className="flex gap-3 rounded-lg border p-4">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
                {i + 1}
              </div>
              <div>
                <p className="text-sm font-medium">{step.title}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">{step.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">Panel ne işe yarar</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {sections.map(({ icon: Icon, title, description }) => (
            <Card key={title}>
              <CardHeader className="flex flex-row items-center gap-2 space-y-0 pb-2">
                <Icon className="h-4 w-4 text-muted-foreground" />
                <CardTitle className="text-base">{title}</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <CardDescription>{description}</CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <div id="planlar" className="scroll-mt-6">
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">Planlar</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {PLANS.map((p) => {
            const isCurrent = business?.plan === p.id;
            return (
              <Card key={p.id} className={cn(isCurrent && "border-primary")}>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    {p.title}
                    {isCurrent && (
                      <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground">
                        Mevcut Planın
                      </span>
                    )}
                  </CardTitle>
                  <CardDescription>{p.price}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-1 pt-0 text-sm text-muted-foreground">
                  {p.features.map((f) => (
                    <p key={f}>• {f}</p>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Plan yükseltmek için şimdilik bizimle doğrudan iletişime geç, ödeme sistemi yakında bu sayfaya eklenecek.
        </p>
        {business && <AdminPlanSwitcher businessId={business.id} />}
      </div>

      <div>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <CircleHelp className="h-4 w-4" /> Sık karşılaşılan sorunlar
        </h2>
        <div className="divide-y rounded-lg border">
          {faqs.map((item) => (
            <details key={item.q} className="group p-4">
              <summary className="cursor-pointer list-none text-sm font-medium marker:content-none">
                <span className="text-muted-foreground group-open:hidden">+</span>
                <span className="hidden text-muted-foreground group-open:inline">−</span>{" "}
                {item.q}
              </summary>
              <p className="mt-2 pl-4 text-sm text-muted-foreground">{item.a}</p>
            </details>
          ))}
        </div>
      </div>

      <div className="rounded-lg border bg-muted/30 p-4">
        <Link
          href={business ? "/dashboard" : "/dashboard/settings"}
          className={cn(buttonVariants(), "gap-1.5")}
        >
          {business ? "Panele Git" : "İşletmeni Oluştur"}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
