import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  ViewChild,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, DOCUMENT, ViewportScroller, isPlatformBrowser } from '@angular/common';
import { Meta, Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { Globe } from 'cobe';
import { UserSubscriptionsService } from '../../core/services/user-subscriptions.service';
import { BrandLogoComponent } from '../../shared/components/ui/brand-logo/brand-logo';

interface OcrSample {
  id: 'electricity' | 'fuel' | 'waste';
  label: string;
  vendor: string;
  docNo: string;
  date: string;
  scope: string;
  rawMetricLabel: string;
  rawMetricValue: string;
  emissionFactor: string;
  co2Result: string;
  confidence: string;
  aiTip: string;
  lines: { label: string; value: string }[];
}

interface WorkflowStep {
  step: number;
  code: string;
  icon: string;
  title: string;
  badge: string;
  desc: string;
  deliverable: string;
  timeSaved: string;
}

@Component({
  selector: 'app-home',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterLink, BrandLogoComponent],
  templateUrl: './home.html',
  styleUrls: ['./home.css', './home-sections.css'],
})
export class HomeComponent implements OnInit, AfterViewInit, OnDestroy {
  private userSubService = inject(UserSubscriptionsService);
  private platformId = inject(PLATFORM_ID);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);
  private hostEl = inject(ElementRef<HTMLElement>);
  private viewportScroller = inject(ViewportScroller);
  private titleService = inject(Title);
  private metaService = inject(Meta);
  private document = inject(DOCUMENT);
  private seoSchemaScript: HTMLScriptElement | null = null;

  @ViewChild('globeCanvas') globeCanvas?: ElementRef<HTMLCanvasElement>;

  // 3D WebGL Globe state
  private globeInstance: Globe | null = null;
  private globeRaf = 0;
  private globePhi = 4.55; // Oriented toward Southeast Asia / Thailand
  private globeTheta = 0.22;
  private pointerInteracting: { x: number; y: number } | null = null;
  private pointerDeltaX = 0;
  private pointerDeltaY = 0;
  private revealObserver: IntersectionObserver | null = null;
  private sectionObserver: IntersectionObserver | null = null;
  private scanTimer: ReturnType<typeof setTimeout> | null = null;
  private simRaf = 0;
  private kpiRaf = 0;
  private scrollHandler: (() => void) | null = null;

  globeReady = false;
  isGlobeDragging = false;
  isMobileMenuOpen = false;

  // Navbar Scrollspy & Progress Bar
  scrollProgress = 0;
  activeSection = '';

  // AI OCR View Mode ('visual' | 'json')
  ocrViewMode: 'visual' | 'json' = 'visual';

  // Animated Control Room KPIs (Mode 3)
  displayKpiCarbon = 1284;
  displayKpiScore = 86.5;
  displayKpiNetZero = 68;

  // Animated Carbon Simulator Display Values
  displayTotalEmission = 38.2;
  displayPotentialSavings = 9.5;
  displayTreesEquivalent = 1061;
  displayCostSavings = 46872;

  // FAQ Accordion State
  openFaqIndex: number | null = 0;
  faqs = [
    {
      q: 'ต้องใช้เวลานานแค่ไหนในการเตรียมข้อมูลเพื่อขอรับรองสำนักงานสีเขียว (Green Office)?',
      a: 'องค์กรส่วนใหญ่ลดเวลาเตรียมเอกสารจาก 3–6 เดือนเหลือเพียง 2–4 สัปดาห์ เพราะระบบจัดโครงสร้างครบทั้ง 6 หมวด มีเช็กลิสต์ชัดเจน และส่งหลักฐานให้ผู้ตรวจประเมินตรวจสอบแบบออนไลน์ได้ทันที',
    },
    {
      q: 'การคำนวณ Carbon Footprint รองรับมาตรฐาน อบก. (TGO) และ ISO 14064-1 หรือไม่?',
      a: 'รองรับเต็มรูปแบบครับ ระบบใช้ค่า Emission Factors อ้างอิงจากองค์การบริหารจัดการก๊าซเรือนกระจก (อบก.) แยกชัดเจนทั้ง Scope 1, 2 และ 3 พร้อมรายงานสรุปที่พร้อมสำหรับการทวนสอบ',
    },
    {
      q: 'AI OCR รองรับบิลรูปแบบไหนบ้าง และข้อมูลบิลขององค์กรปลอดภัยแค่ไหน?',
      a: 'รองรับทั้งภาพถ่ายและไฟล์ PDF ของบิลค่าไฟฟ้า (MEA/PEA), ใบกำกับภาษีน้ำมัน, และใบชั่งน้ำหนักขยะ โดยข้อมูลทุกองค์กรแยกสิทธิ์การเข้าถึง (Multi-Tenant Isolation) และเข้ารหัสมาตรฐานสากล',
    },
    {
      q: 'เริ่มต้นใช้งานฟรีมีข้อจำกัดอะไร และสามารถอัปเกรดภายหลังได้หรือไม่?',
      a: 'แพ็กเกจ Free Plan สามารถสร้างบัญชีองค์กร ทดลองบันทึกคาร์บอน และทำแบบประเมินตนเองเบื้องต้นได้ทันทีโดยไม่ต้องผูกบัตรเครดิต และสามารถอัปเกรดเป็น Business หรือ Enterprise ได้ทุกเมื่อโดยข้อมูลเดิมอยู่ครบทั้งหมด',
    },
    {
      q: 'หากองค์กรมีหลายสาขาหรือต้องการให้ผู้ตรวจประเมินภายนอกเข้ามาตรวจ ระบบรองรับไหม?',
      a: 'รองรับครับ ระบบมี Portal แยกเฉพาะสำหรับผู้ดูแลองค์กร, ผู้บริหาร, พนักงาน และผู้ตรวจประเมิน (Assessor) พร้อมศูนย์แก้ไขข้อมูล (Revision Center) เพื่อติดตามสถานะแต่ละจุดแบบเรียลไทม์',
    },
  ];

  // Pricing state (source of truth: DB)
  plans: any[] = [];
  plansLoading = true;
  plansLoadError = false;
  billingCycle: 'monthly' | 'yearly' = 'monthly';

  // Control Room state (1: Ingest, 2: Live AI OCR Sandbox, 3: Net-Zero Analytics)
  controlStep: 1 | 2 | 3 = 2;
  selectedOcrId: 'electricity' | 'fuel' | 'waste' = 'electricity';
  isScanning = false;

  ocrSamples: OcrSample[] = [
    {
      id: 'electricity',
      label: 'บิลค่าไฟฟ้า (MEA)',
      vendor: 'การไฟฟ้านครหลวง (MEA)',
      docNo: 'INV-2026-08491',
      date: '24 ธ.ค. 2569',
      scope: 'Scope 2 • พลังงานไฟฟ้า',
      rawMetricLabel: 'ปริมาณการใช้ไฟฟ้า',
      rawMetricValue: '4,250 kWh',
      emissionFactor: '0.4997 kgCO₂e/kWh (TGO)',
      co2Result: '2.12 tCO₂e',
      confidence: '99.4%',
      aiTip: 'การใช้ไฟฟ้าช่วง 13:00–15:00 สูงกว่าค่าเฉลี่ย 14% แนะนำตั้งอุณหภูมิแอร์ที่ 25°C',
      lines: [
        { label: 'เลขที่ใบแจ้งหนี้', value: 'INV-2026-08491' },
        { label: 'หน่วยไฟฟ้าสุทธิ', value: '4,250 kWh' },
        { label: 'ยอดรวมค่าไฟฟ้า', value: '฿19,125.00' },
      ],
    },
    {
      id: 'fuel',
      label: 'ใบเสร็จน้ำมัน (Fleet)',
      vendor: 'PTT Station Corporate',
      docNo: 'TAX-9920418',
      date: '22 ธ.ค. 2569',
      scope: 'Scope 1 • การเผาไหม้เคลื่อนที่',
      rawMetricLabel: 'น้ำมันดีเซล B7',
      rawMetricValue: '680 ลิตร',
      emissionFactor: '2.7078 kgCO₂e/L (TGO)',
      co2Result: '1.84 tCO₂e',
      confidence: '98.9%',
      aiTip: 'รวมรอบจัดส่งสายตะวันออกช่วยลดระยะทางวิ่งรถได้ ~18% ต่อเดือน',
      lines: [
        { label: 'เลขที่ใบกำกับภาษี', value: 'TAX-9920418' },
        { label: 'ปริมาณเชื้อเพลิง', value: '680.00 ลิตร' },
        { label: 'มูลค่ารวม VAT', value: '฿22,440.00' },
      ],
    },
    {
      id: 'waste',
      label: 'ใบชั่งขยะสำนักงาน',
      vendor: 'GreenLoop Recycling Co.',
      docNo: 'WST-2569-112',
      date: '20 ธ.ค. 2569',
      scope: 'Scope 3 • ของเสียจากการดำเนินงาน',
      rawMetricLabel: 'ขยะทั่วไปส่งฝังกลบ',
      rawMetricValue: '520 kg',
      emissionFactor: '0.9400 kgCO₂e/kg (TGO)',
      co2Result: '0.49 tCO₂e',
      confidence: '99.1%',
      aiTip: 'คัดแยกขยะอินทรีย์และกระดาษเพิ่มจะช่วยลดการปล่อย Scope 3 ได้ถึง 35%',
      lines: [
        { label: 'รหัสใบชั่งน้ำหนัก', value: 'WST-2569-112' },
        { label: 'น้ำหนักสุทธิ', value: '520.0 kg' },
        { label: 'สัดส่วนรีไซเคิลได้', value: '42%' },
      ],
    },
  ];

  // Platform Modules (Unified — replaces duplicated Rack + Bento)
  solutionCards = [
    {
      id: 'carbon-footprint',
      eyebrow: '01 / CARBON ACCOUNTING',
      title: 'Carbon Footprint (CFO)',
      summary: 'รวมข้อมูล Scope 1–3 เชื่อม Emission Factors มาตรฐาน อบก. พร้อมแดชบอร์ดเรียลไทม์',
      detail:
        'คำนวณการปล่อยก๊าซเรือนกระจกครบทั้ง 3 Scope อัตโนมัติ เปรียบเทียบรายเดือน-รายปี และตั้งเป้า Net-Zero ได้ทันที',
      icon: 'fa-cloud',
      badge: 'TGO & ISO 14064',
    },
    {
      id: 'green-office',
      eyebrow: '02 / GREEN OFFICE',
      title: 'สำนักงานสีเขียว 6 หมวด',
      summary: 'ประเมินตนเอง แนบไฟล์หลักฐาน และติดตามสถานะกับผู้ตรวจประเมินได้ในพื้นที่เดียว',
      detail:
        'ครอบคลุมเกณฑ์สำนักงานสีเขียวครบทุกหมวด จัดเก็บหลักฐานบน Cloud พร้อมระบบแจ้งเตือนจุดที่ต้องแก้ไข (Revision Center)',
      icon: 'fa-leaf',
      badge: '6 Categories Ready',
    },
    {
      id: 'ai-ocr',
      eyebrow: '03 / AI INTELLIGENCE',
      title: 'AI OCR & GreenBot',
      summary: 'สแกนบิลค่าไฟ ค่าน้ำมัน และใบเสร็จอัตโนมัติ ลดขั้นตอนการกรอกข้อมูลด้วยตนเอง',
      detail:
        'ดึงตัวเลขจากภาพถ่ายหรือ PDF พร้อมแปลงหน่วยและส่งเข้าสู่ตารางคาร์บอนทันที โดยมี AI GreenBot ช่วยวิเคราะห์จุดลดต้นทุน',
      icon: 'fa-wand-magic-sparkles',
      badge: 'AI Document Scan',
    },
  ];
  flippedCards = new Set<string>();

  // Platform Explorer & Dual-Role Switcher
  activePortal: 'org' | 'assessor' = 'org';
  activeTab: 'cfo' | 'green-office' | 'ai-ocr' | 'reports' = 'cfo';

  portalHighlights = {
    org: {
      headline: 'สำหรับองค์กรและทีมความยั่งยืน',
      sub: 'ลดเวลาทำบัญชีคาร์บอนและเตรียมเอกสาร Green Office จากหลายเดือนเหลือไม่กี่วัน',
      points: [
        'สแกนบิลพลังงานด้วย AI OCR แล้วคำนวณ Scope 1–3 อัตโนมัติ',
        'อัปโหลดหลักฐานครบ 6 หมวด พร้อมรู้คะแนนความพร้อมแบบเรียลไทม์',
        'ส่งออกรายงานมาตรฐาน อบก. และ ESG Report ได้ในคลิกเดียว',
      ],
      ctaLabel: 'ลงทะเบียนองค์กรฟรี',
      ctaLink: '/register',
    },
    assessor: {
      headline: 'สำหรับผู้ตรวจประเมินอิสระ (Assessor)',
      sub: 'ตรวจหลักฐาน ให้คะแนน และออกรายงานรับรองได้ไวขึ้นด้วย Workspace เฉพาะทาง',
      points: [
        'ดูหลักฐานแยกตามหมวดและเกณฑ์ย่อย พร้อมประวัติการแก้ไขครบถ้วน',
        'แจ้งขอเอกสารเพิ่มเติม (Revision) ไปยังองค์กรได้ทันทีในระบบ',
        'สรุปผลคะแนนระดับ G-Platinum / G-Plus / G-Gold / G-Silver / G-Bronze และออกรายงานอัตโนมัติ',
      ],
      ctaLabel: 'สมัครเป็นผู้ตรวจประเมิน',
      ctaLink: '/register/assessor',
    },
  };

  // Interactive Carbon & ROI Simulator
  electricityCost = 18000; // THB/month
  gasolineLiters = 420; // Liters/month
  wasteKg = 260; // kg/month
  activePreset: 'small' | 'medium' | 'enterprise' = 'medium';

  // Interactive 4-Step Workflow
  activeStep = 1;
  workflowSteps: WorkflowStep[] = [
    {
      step: 1,
      code: '01',
      icon: 'fa-file-invoice-dollar',
      title: 'นำเข้าข้อมูลและเอกสารอัตโนมัติ',
      badge: 'Data Ingestion',
      desc: 'ถ่ายรูปหรืออัปโหลดบิลค่าไฟฟ้า ค่าน้ำมัน และเอกสารหลักฐาน Green Office ทั้ง 6 หมวดเข้าสู่ระบบกลาง ไม่ต้องรวมไฟล์ Excel กระจัดกระจาย',
      deliverable: 'คลังหลักฐานดิจิทัลแยกหมวดพร้อมตรวจสอบ',
      timeSaved: 'จัดเก็บเอกสารเป็นระบบ',
    },
    {
      step: 2,
      code: '02',
      icon: 'fa-microchip',
      title: 'AI ประมวลผลและคำนวณ Carbon',
      badge: 'AI Processing',
      desc: 'AI OCR อ่านตัวเลขจากเอกสารและจับคู่ค่า Emission Factors ล่าสุดของ อบก. โดยอัตโนมัติ แยกสัดส่วน Scope 1, 2 และ 3 อย่างแม่นยำ',
      deliverable: 'บัญชีคาร์บอนองค์กร (CFO) พร้อมคำแนะนำลดพลังงาน',
      timeSaved: 'คำนวณตามค่า EF อัตโนมัติ',
    },
    {
      step: 3,
      code: '03',
      icon: 'fa-user-check',
      title: 'ผู้ตรวจประเมินตรวจสอบและให้คะแนน',
      badge: 'Assessor Verification',
      desc: 'ผู้ตรวจประเมินเข้าตรวจหลักฐานในระบบโดยตรง หากจุดใดไม่ครบสามารถส่งคำขอแก้ไข (Revision) และติดตามสถานะได้แบบเรียลไทม์',
      deliverable: 'ผลการตรวจประเมินที่โปร่งใสและตรวจสอบย้อนหลังได้',
      timeSaved: 'ติดตามการแก้ไขแบบเรียลไทม์',
    },
    {
      step: 4,
      code: '04',
      icon: 'fa-chart-pie',
      title: 'ออกรายงานสรุปและ Dashboard ทันที',
      badge: 'Executive & ESG Ready',
      desc: 'ผู้บริหารเห็นภาพรวมคาร์บอน เป้าหมาย Net-Zero และคะแนนสำนักงานสีเขียวบนแดชบอร์ดเดียว พร้อมส่งออกรายงาน PDF สำหรับยื่นรับรอง',
      deliverable: 'รายงาน ESG & Green Office Certificate Ready',
      timeSaved: 'ส่งออกรายงานใน 1 คลิก',
    },
  ];

  // Computed Getters
  get currentOcrSample(): OcrSample {
    return this.ocrSamples.find((s) => s.id === this.selectedOcrId) ?? this.ocrSamples[0];
  }

  get currentOcrJson(): string {
    const s = this.currentOcrSample;
    return JSON.stringify(
      {
        document_id: s.docNo,
        vendor: s.vendor,
        category: s.id,
        scope: s.scope,
        extracted_value: s.rawMetricValue,
        emission_factor: s.emissionFactor,
        calculated_emission: s.co2Result,
        ai_confidence: s.confidence,
        status: 'VERIFIED_READY',
      },
      null,
      2,
    );
  }

  get currentWorkflowStep(): WorkflowStep {
    return this.workflowSteps.find((s) => s.step === this.activeStep) ?? this.workflowSteps[0];
  }

  get electricityEmission(): number {
    const kWh = this.electricityCost / 4.5;
    return (kWh * 0.4997 * 12) / 1000; // tCO2e/year
  }

  get fuelEmission(): number {
    return (this.gasolineLiters * 2.24 * 12) / 1000; // tCO2e/year
  }

  get wasteEmission(): number {
    return (this.wasteKg * 0.94 * 12) / 1000; // tCO2e/year
  }

  get totalEmission(): number {
    return this.electricityEmission + this.fuelEmission + this.wasteEmission;
  }

  get electricityShare(): number {
    return this.totalEmission > 0 ? (this.electricityEmission / this.totalEmission) * 100 : 0;
  }

  get fuelShare(): number {
    return this.totalEmission > 0 ? (this.fuelEmission / this.totalEmission) * 100 : 0;
  }

  get wasteShare(): number {
    return this.totalEmission > 0 ? (this.wasteEmission / this.totalEmission) * 100 : 0;
  }

  get potentialSavings(): number {
    return this.totalEmission * 0.25; // 25% avg optimization
  }

  get treesEquivalent(): number {
    return Math.round(this.potentialSavings / 0.009); // ~9 kg CO2 / tree / year
  }

  get estimatedCostSavings(): number {
    return Math.round((this.electricityCost * 0.14 + this.gasolineLiters * 33 * 0.12) * 12);
  }

  ngOnInit() {
    this.setupSeoMetadata();
    this.syncSimulatorDisplayImmediate();
    if (isPlatformBrowser(this.platformId)) {
      this.viewportScroller.setOffset(() => {
        const nav = (this.hostEl.nativeElement as HTMLElement).querySelector('.main-nav');
        return [0, nav ? Math.ceil(nav.getBoundingClientRect().height) : 70];
      });
      this.loadPlans();
    }
  }

  ngAfterViewInit() {
    if (isPlatformBrowser(this.platformId)) {
      void this.initWebGLGlobe();
      this.initScrollReveal();
      this.initScrollSpy();
    }
  }

  ngOnDestroy() {
    if (isPlatformBrowser(this.platformId)) {
      this.viewportScroller.setOffset([0, 0]);
      cancelAnimationFrame(this.globeRaf);
      cancelAnimationFrame(this.simRaf);
      cancelAnimationFrame(this.kpiRaf);
      this.globeInstance?.destroy();
      this.revealObserver?.disconnect();
      this.sectionObserver?.disconnect();
      if (this.scrollHandler) {
        window.removeEventListener('scroll', this.scrollHandler);
      }
    }
    if (this.scanTimer) {
      clearTimeout(this.scanTimer);
    }
    if (this.seoSchemaScript?.parentNode) {
      this.seoSchemaScript.parentNode.removeChild(this.seoSchemaScript);
      this.seoSchemaScript = null;
    }
  }

  // --- 3D WEBGL GLOBE (COBE v2, SSR-Safe Dynamic Import) ---
  private async initWebGLGlobe() {
    const canvas = this.globeCanvas?.nativeElement;
    if (!canvas) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    try {
      const { default: createGlobe } = await import('cobe');
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const size = Math.min(canvas.parentElement?.clientWidth || 520, 560);

      const baseArcs: Array<{ from: [number, number]; to: [number, number] }> = [
        { from: [13.7563, 100.5018], to: [1.3521, 103.8198] }, // Bangkok -> Singapore
        { from: [13.7563, 100.5018], to: [35.6762, 139.6503] }, // Bangkok -> Tokyo
        { from: [13.7563, 100.5018], to: [47.3769, 8.5417] }, // Bangkok -> Zurich
        { from: [13.7563, 100.5018], to: [-33.8688, 151.2093] }, // Bangkok -> Sydney
        { from: [13.7563, 100.5018], to: [51.5072, -0.1276] }, // Bangkok -> London
      ];

      this.globeInstance = createGlobe(canvas, {
        devicePixelRatio: dpr,
        width: size * dpr,
        height: size * dpr,
        phi: this.globePhi,
        theta: this.globeTheta,
        dark: 0,
        diffuse: 1.35,
        mapSamples: 18000,
        mapBrightness: 2.2,
        mapBaseBrightness: 0.08,
        baseColor: [0.92, 0.99, 0.96],
        markerColor: [0.02, 0.59, 0.41],
        glowColor: [0.65, 0.96, 0.84],
        arcColor: [0.06, 0.72, 0.5],
        arcWidth: 0.6,
        arcHeight: 0.28,
        markerElevation: 0.04,
        markers: [
          { location: [13.7563, 100.5018], size: 0.11 }, // Bangkok HQ
          { location: [18.7883, 98.9853], size: 0.055 }, // Chiang Mai
          { location: [7.8804, 98.3923], size: 0.05 }, // Phuket
          { location: [1.3521, 103.8198], size: 0.065 }, // Singapore
          { location: [35.6762, 139.6503], size: 0.065 }, // Tokyo
          { location: [47.3769, 8.5417], size: 0.06 }, // Zurich
          { location: [51.5072, -0.1276], size: 0.06 }, // London
          { location: [-33.8688, 151.2093], size: 0.055 }, // Sydney
        ],
        arcs: baseArcs.map((a) => ({ ...a, progress: 1 })),
      });

      this.globeReady = true;
      this.cdr.markForCheck();

      let tick = 0;
      const animate = () => {
        if (!this.globeInstance) return;
        if (!this.pointerInteracting && !prefersReducedMotion) {
          this.globePhi += 0.0032;
        }
        tick += 0.008;

        const animatedArcs = baseArcs.map((arc, idx) => {
          const phase = (tick + idx * 0.22) % 1.4;
          const end = Math.min(phase, 1);
          const start = Math.max(0, phase - 0.55);
          return {
            ...arc,
            progress: [start, end] as [number, number],
          };
        });

        this.globeInstance.update({
          phi: this.globePhi + this.pointerDeltaX,
          theta: Math.max(-0.5, Math.min(0.65, this.globeTheta + this.pointerDeltaY)),
          arcs: prefersReducedMotion ? baseArcs.map((a) => ({ ...a, progress: 1 })) : animatedArcs,
        });

        this.globeRaf = requestAnimationFrame(animate);
      };

      this.globeRaf = requestAnimationFrame(animate);
    } catch {
      this.globeReady = false;
      this.cdr.markForCheck();
    }
  }

  onGlobePointerDown(event: PointerEvent) {
    this.pointerInteracting = { x: event.clientX, y: event.clientY };
    this.isGlobeDragging = true;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  onGlobePointerMove(event: PointerEvent) {
    if (!this.pointerInteracting) return;
    const dx = event.clientX - this.pointerInteracting.x;
    const dy = event.clientY - this.pointerInteracting.y;
    this.pointerDeltaX = dx / 180;
    this.pointerDeltaY = dy / 260;
  }

  onGlobePointerUp() {
    if (this.pointerInteracting) {
      this.globePhi += this.pointerDeltaX;
      this.globeTheta = Math.max(-0.5, Math.min(0.65, this.globeTheta + this.pointerDeltaY));
      this.pointerDeltaX = 0;
      this.pointerDeltaY = 0;
      this.pointerInteracting = null;
    }
    this.isGlobeDragging = false;
  }

  // --- HERO 3D PARALLAX STAGE ---
  moveHeroStage(event: PointerEvent) {
    const el = event.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty('--stage-x', `${(x * 18).toFixed(1)}px`);
    el.style.setProperty('--stage-y', `${(y * 18).toFixed(1)}px`);
  }

  resetHeroStage(event: PointerEvent) {
    const el = event.currentTarget as HTMLElement;
    el.style.setProperty('--stage-x', '0px');
    el.style.setProperty('--stage-y', '0px');
  }

  // --- 3D MAGNETIC TILT + CURSOR SPOTLIGHT ---
  onCardPointerMove(event: PointerEvent) {
    const card = event.currentTarget as HTMLElement;
    const rect = card.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * 7;
    const ry = (px - 0.5) * 7;
    card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    card.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    card.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
  }

  onCardPointerLeave(event: PointerEvent) {
    const card = event.currentTarget as HTMLElement;
    card.style.setProperty('--rx', '0deg');
    card.style.setProperty('--ry', '0deg');
  }

  // --- SCROLL REVEAL ---
  private initScrollReveal() {
    const nodes: NodeListOf<HTMLElement> =
      this.hostEl.nativeElement.querySelectorAll('[data-reveal]');
    if (!nodes.length || typeof IntersectionObserver === 'undefined') {
      nodes.forEach((n: HTMLElement) => n.classList.add('is-visible'));
      return;
    }
    this.revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            this.revealObserver?.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );
    nodes.forEach((n: HTMLElement) => this.revealObserver?.observe(n));
  }

  // --- SCROLLSPY & READING PROGRESS ---
  private initScrollSpy() {
    const updateProgress = () => {
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      const next = scrollable > 0 ? Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100)) : 0;
      if (window.scrollY < 180 && this.activeSection !== '') {
        this.activeSection = '';
        this.cdr.markForCheck();
      }
      if (Math.abs(next - this.scrollProgress) >= 0.4) {
        this.scrollProgress = next;
        this.cdr.markForCheck();
      }
    };
    this.scrollHandler = updateProgress;
    window.addEventListener('scroll', updateProgress, { passive: true });
    updateProgress();

    const navSectionIds = new Set(['control-room', 'modules', 'simulator', 'workflow', 'pricing']);
    const observeIds = [...navSectionIds, 'faq', 'closing-cta'];
    if (typeof IntersectionObserver !== 'undefined') {
      this.sectionObserver = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((e) => e.isIntersecting)
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
          if (visible) {
            const nextActive = navSectionIds.has(visible.target.id) ? visible.target.id : '';
            if (nextActive !== this.activeSection) {
              this.activeSection = nextActive;
              this.cdr.markForCheck();
            }
          }
        },
        { threshold: [0.2, 0.45], rootMargin: '-18% 0px -45% 0px' },
      );
      observeIds.forEach((id) => {
        const el = this.hostEl.nativeElement.querySelector(`#${id}`);
        if (el) this.sectionObserver?.observe(el);
      });
    }
  }

  // --- CONTROL ROOM & LIVE AI OCR SANDBOX ---
  setControlStep(step: 1 | 2 | 3) {
    this.controlStep = step;
    if (step === 2) {
      this.triggerScanPulse();
    } else if (step === 3) {
      this.animateControlRoomKpis();
    }
  }

  setOcrViewMode(mode: 'visual' | 'json') {
    this.ocrViewMode = mode;
  }

  toggleFaq(index: number) {
    this.openFaqIndex = this.openFaqIndex === index ? null : index;
  }

  private animateControlRoomKpis() {
    if (!isPlatformBrowser(this.platformId)) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      this.displayKpiCarbon = 1284;
      this.displayKpiScore = 86.5;
      this.displayKpiNetZero = 68;
      return;
    }
    cancelAnimationFrame(this.kpiRaf);
    const start = performance.now();
    const duration = 650;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      this.displayKpiCarbon = Math.round(1284 * ease);
      this.displayKpiScore = Number((86.5 * ease).toFixed(1));
      this.displayKpiNetZero = Math.round(68 * ease);
      this.cdr.markForCheck();
      if (t < 1) {
        this.kpiRaf = requestAnimationFrame(step);
      }
    };
    this.kpiRaf = requestAnimationFrame(step);
  }

  selectOcrSample(id: 'electricity' | 'fuel' | 'waste') {
    this.selectedOcrId = id;
    this.controlStep = 2;
    this.triggerScanPulse();
  }

  private triggerScanPulse() {
    if (this.scanTimer) clearTimeout(this.scanTimer);
    this.isScanning = true;
    this.cdr.markForCheck();
    this.scanTimer = setTimeout(() => {
      this.isScanning = false;
      this.cdr.markForCheck();
    }, 650);
  }

  // --- MODULE FLIP & EXPLORER ---
  toggleSolutionCard(id: string) {
    if (this.flippedCards.has(id)) {
      this.flippedCards.delete(id);
    } else {
      this.flippedCards.add(id);
    }
  }

  setActiveTab(tab: 'cfo' | 'green-office' | 'ai-ocr' | 'reports') {
    this.activeTab = tab;
  }

  setActivePortal(portal: 'org' | 'assessor') {
    this.activePortal = portal;
  }

  setActiveStep(step: number) {
    this.activeStep = step;
  }

  // --- CARBON SIMULATOR ---
  applySimulatorPreset(preset: 'small' | 'medium' | 'enterprise') {
    this.activePreset = preset;
    if (preset === 'small') {
      this.electricityCost = 9000;
      this.gasolineLiters = 160;
      this.wasteKg = 100;
    } else if (preset === 'medium') {
      this.electricityCost = 18000;
      this.gasolineLiters = 420;
      this.wasteKg = 260;
    } else {
      this.electricityCost = 65000;
      this.gasolineLiters = 1400;
      this.wasteKg = 860;
    }
    this.animateSimulatorNumbers();
  }

  updateElectricity(event: Event) {
    this.electricityCost = Number((event.target as HTMLInputElement).value);
    this.syncSimulatorDisplayImmediate();
  }

  updateGasoline(event: Event) {
    this.gasolineLiters = Number((event.target as HTMLInputElement).value);
    this.syncSimulatorDisplayImmediate();
  }

  updateWaste(event: Event) {
    this.wasteKg = Number((event.target as HTMLInputElement).value);
    this.syncSimulatorDisplayImmediate();
  }

  private syncSimulatorDisplayImmediate() {
    this.displayTotalEmission = this.totalEmission;
    this.displayPotentialSavings = this.potentialSavings;
    this.displayTreesEquivalent = this.treesEquivalent;
    this.displayCostSavings = this.estimatedCostSavings;
  }

  private animateSimulatorNumbers() {
    if (!isPlatformBrowser(this.platformId)) {
      this.syncSimulatorDisplayImmediate();
      return;
    }
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      this.syncSimulatorDisplayImmediate();
      return;
    }
    cancelAnimationFrame(this.simRaf);
    const fromTotal = this.displayTotalEmission;
    const fromSavings = this.displayPotentialSavings;
    const fromTrees = this.displayTreesEquivalent;
    const fromCost = this.displayCostSavings;

    const toTotal = this.totalEmission;
    const toSavings = this.potentialSavings;
    const toTrees = this.treesEquivalent;
    const toCost = this.estimatedCostSavings;

    const start = performance.now();
    const duration = 520;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      this.displayTotalEmission = fromTotal + (toTotal - fromTotal) * ease;
      this.displayPotentialSavings = fromSavings + (toSavings - fromSavings) * ease;
      this.displayTreesEquivalent = Math.round(fromTrees + (toTrees - fromTrees) * ease);
      this.displayCostSavings = Math.round(fromCost + (toCost - fromCost) * ease);
      this.cdr.markForCheck();
      if (t < 1) {
        this.simRaf = requestAnimationFrame(step);
      }
    };
    this.simRaf = requestAnimationFrame(step);
  }

  toggleMobileMenu() {
    this.isMobileMenuOpen = !this.isMobileMenuOpen;
  }

  openOcrDemo(event?: Event) {
    this.setControlStep(2);
    this.scrollToSection('control-room', event);
  }

  scrollToSection(sectionId: string, event?: Event) {
    event?.preventDefault();
    this.isMobileMenuOpen = false;
    if (!isPlatformBrowser(this.platformId)) return;

    const target = document.getElementById(sectionId);
    if (!target) return;

    // Walk offsetParent to get true layout Y, unaffected by CSS transform (e.g. data-reveal)
    let top = 0;
    let el: HTMLElement | null = target;
    while (el) {
      top += el.offsetTop;
      el = el.offsetParent as HTMLElement | null;
    }

    const nav = (this.hostEl.nativeElement as HTMLElement).querySelector('.main-nav');
    const navHeight = nav ? Math.ceil(nav.getBoundingClientRect().height) : 70;

    target.classList.add('is-visible');
    this.activeSection = sectionId;
    window.history.replaceState(null, '', `#${sectionId}`);
    window.scrollTo({ top: Math.max(0, top - navHeight), behavior: 'smooth' });
  }

  // --- SEO METADATA & STRUCTURED DATA (SSR-SAFE) ---
  private setupSeoMetadata() {
    const pageTitle = 'GreenSync — แพลตฟอร์มคาร์บอนฟุตพรินต์ (CFO) และสำนักงานสีเขียว (Green Office) ด้วย AI';
    const pageDesc =
      'จัดการคาร์บอนฟุตพรินต์องค์กร (Scope 1–3) ตามมาตรฐาน อบก. (TGO) และประเมินสำนักงานสีเขียวครบ 6 หมวด พร้อม AI OCR สแกนบิลอัตโนมัติและแดชบอร์ด ESG แบบเรียลไทม์';

    this.titleService.setTitle(pageTitle);
    this.metaService.updateTag({ name: 'description', content: pageDesc });
    this.metaService.updateTag({ property: 'og:title', content: pageTitle });
    this.metaService.updateTag({ property: 'og:description', content: pageDesc });
    this.metaService.updateTag({ property: 'og:type', content: 'website' });

    const existing = this.document.getElementById('greensync-software-schema');
    if (existing) return;

    const script = this.document.createElement('script');
    script.id = 'greensync-software-schema';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'GreenSync',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      inLanguage: 'th',
      description: pageDesc,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'THB',
      },
    });
    this.document.head.appendChild(script);
    this.seoSchemaScript = script;
  }

  // --- PRICING VIEW HELPERS ---
  isFeaturedPlan(plan: any): boolean {
    return plan?.badge === 'popular' || plan?.badge === 'recommended';
  }

  getPlanTierLabel(plan: any): string {
    if (plan?.tier_badge) return plan.tier_badge;
    if (plan?.price_per_month === 0) return 'Starter Tier';
    if (this.isFeaturedPlan(plan) || String(plan?.plan_name ?? '').toLowerCase().includes('pro')) {
      return 'Business Tier';
    }
    return 'Enterprise Tier';
  }

  getPlanCtaLabel(plan: any): string {
    if (plan?.cta_label) return plan.cta_label;
    if (plan?.price_per_month === 0) return 'เริ่มต้นใช้งานฟรี';
    if (this.isFeaturedPlan(plan) || String(plan?.plan_name ?? '').toLowerCase().includes('pro')) {
      return 'สมัครสมาชิกระดับโปร';
    }
    return 'ติดต่อฝ่ายบริการองค์กร';
  }

  getPlanCtaRoute(_plan: any): string {
    return '/register';
  }

  getPlanQueryParams(plan: any): Record<string, string> | null {
    if (!plan || plan.price_per_month === 0) return null;
    const planSlug = String(plan.plan_name ?? '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '-');
    return planSlug ? { plan: planSlug, cycle: this.billingCycle } : { cycle: this.billingCycle };
  }

  getDisplayedMonthlyPrice(plan: any): number {
    const monthly = Number(plan?.price_per_month ?? 0);
    if (monthly <= 0) return 0;
    return this.billingCycle === 'yearly' ? Math.round(monthly * 0.8) : monthly;
  }

  getYearlySavings(plan: any): number {
    const monthly = Number(plan?.price_per_month ?? 0);
    if (monthly <= 0) return 0;
    return Math.round(monthly * 12 * 0.2);
  }

  getMaxUsersLabel(plan: any): string {
    const maxUsers = Number(plan?.max_users ?? 0);
    return maxUsers >= 999 ? 'ไม่จำกัด' : String(maxUsers);
  }

  // --- LOAD PRICING PLANS FROM DATABASE ---
  loadPlans() {
    this.userSubService
      .getPlans()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.plansLoading = false;
          if (res && res.length > 0) {
            this.plans = res.map((plan: any, index: number) => {
              let badge = '';
              if (index === 0) badge = 'starter';
              else if (index === 1) badge = 'popular';
              else if (index === 2) badge = 'enterprise';
              return {
                ...plan,
                badge: plan.badge || badge,
              };
            });
          }
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.plansLoading = false;
          this.plansLoadError = true;
          console.error('Failed to load plans from database:', err);
          this.cdr.markForCheck();
        },
      });
  }
}
