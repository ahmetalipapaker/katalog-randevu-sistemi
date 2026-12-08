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
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    title: "İşletmeni oluştur",
    description: "Ayarlar'dan işletmenin adını ve türünü seç.",
  },
  {
    title: "Ürün veya hizmetlerini ekle",
    description: "Katalog Yönetimi'nden ürünlerini, fiyatlarını ve fotoğraflarını ekle.",
  },
  {
    title: "Sayfanı güzelleştir",
    description: "Ayarlar'dan logonu yükle, rengini ve yazı tipini seç.",
  },
  {
    title: "QR kodunu paylaş",
    description: "Genel Bakış'taki QR kodu indirip masana ya da vitrine as. Müşteri okutunca sayfan açılır.",
  },
];

export default async function GuidePage() {
  const business = await getCurrentBusiness();
  const showStaffCard = !business || business.business_type === "barber";

  const isBarber = business?.business_type === "barber";
  const exampleCategory = isBarber ? "Saç Kesimi" : "Sıcak İçecekler";
  const examplePrompt = isBarber ? "Sakal tıraşının fiyatını 250 TL yap" : "Latte'nin fiyatını 95 TL yap";

  const sections = [
    {
      icon: BookOpen,
      title: "Katalog Yönetimi",
      description: `Önce bir kategori oluştur, örneğin "${exampleCategory}". Sonra içine ${isBarber ? "hizmetlerini" : "ürünlerini"} ekle. Bir ürünü silmeden gizlemek için düzenle ve "Müşterilere görünsün" işaretini kaldır. Yaptığın değişiklikler müşteri sayfana hemen yansır.`,
    },
    {
      icon: Sparkles,
      title: "AI Asistan",
      description: `Ne istediğini yaz, örneğin "${examplePrompt}". Asistan sana bir öneri gösterir. "Uygula"ya basmadan hiçbir şey değişmez. Günlük mesaj sınırı vardır, ertesi gün yenilenir.`,
    },
    ...(showStaffCard
      ? [
          {
            icon: Users,
            title: "Çalışanlar",
            description:
              "Çalışan eklersen müşteri randevu alırken çalışanı da seçer. Her çalışanın takvimi ayrıdır, aynı saate iki farklı çalışana randevu verilebilir. Çalışan eklemezsen tek bir takvim kullanılır.",
          },
        ]
      : []),
    {
      icon: CalendarDays,
      title: "Randevular",
      description:
        "Gelen randevu ve rezervasyonları gün gün burada görür, onaylar ya da iptal edersin. Randevuya 24 saatten fazla varsa müşteri kendisi de iptal edebilir.",
    },
    {
      icon: Settings,
      title: "Ayarlar",
      description:
        "İşletme adını, logonu, renklerini, yazı tipini ve çalışma saatlerini buradan değiştirirsin. Müşteriler sadece açık olduğun saatlere rezervasyon yapabilir. Hazır şablonlardan birine tıklarsan görünüm tek seferde ayarlanır.",
    },
    {
      icon: QrCode,
      title: "QR Kod",
      description:
        "Genel Bakış'taki QR kodu indirip bastır ya da linkini paylaş. Müşteri telefonuyla okutunca, uygulama indirmeden sayfan açılır. Kataloğu değiştirsen de QR kodu yeniden basman gerekmez.",
    },
  ];

  const faqs = [
    {
      q: "Eklediğim ürün müşteri sayfasında görünmüyor",
      a: 'Ürünü düzenle ve "Müşterilere görünsün" işaretli mi bak. İşaretli değilse ürün gizlidir.',
    },
    {
      q: "AI Asistan \"limite ulaştın\" diyor",
      a: "Asistanın günlük mesaj sınırı var. Yarın tekrar kullanabilirsin.",
    },
    {
      q: "Müşteri \"Bu saat az önce doldu\" uyarısı alıyor",
      a: "O saati az önce başka bir müşteri almış. Müşteri başka bir saat seçmeli.",
    },
    {
      q: "Müşteri randevusunu iptal edemiyor",
      a: "Randevuya 24 saatten az kaldıysa müşteri iptal edemez. Randevular sayfasından sen iptal edebilirsin.",
    },
    {
      q: "Logo veya kapak fotoğrafım yüklenmiyor",
      a: "Fotoğraf en fazla 10 MB olabilir. Kırparken hata alırsan daha küçük bir alan seç.",
    },
    {
      q: "Değişiklik yaptım ama sayfada eski hali görünüyor",
      a: "Birkaç saniye bekleyip sayfayı yenile.",
    },
  ];

  return (
    <div className="max-w-3xl space-y-8">
      <PageHeader title="Kullanım Kılavuzu" description="Paneli adım adım nasıl kullanacağını buradan öğren." />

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
