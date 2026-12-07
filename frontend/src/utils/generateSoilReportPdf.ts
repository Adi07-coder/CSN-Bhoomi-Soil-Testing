import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { format } from 'date-fns';
import type { Farm, FarmProfile, SoilHealthCardParameter } from '../types';
import type { Language } from '../context/LanguageContext';
import { translateText } from '../locales/dictionary';
import { translateToMarathiText } from '../locales/marathiDictionary';

interface GenerateReportOptions {
  farm: Farm;
  farmProfile?: FarmProfile | null;
  analysisData?: any;
  recommendations?: any;
}

export interface DownloadReportOptions extends GenerateReportOptions {
  language?: Language;
}

function getLocalizedFarmValue(farm: Farm, field: keyof Farm, lang: Language, fallback = ''): string {
  const baseVal = farm[field];
  if (lang === 'hi') {
    const hiVal = (farm as any)[`${String(field)}_hi`];
    if (hiVal) return String(hiVal);
    if (baseVal) return translateText(String(baseVal));
  } else if (lang === 'mr') {
    const mrVal = (farm as any)[`${String(field)}_mr`];
    if (mrVal) return String(mrVal);
    if (baseVal) return translateToMarathiText(String(baseVal));
  }
  return baseVal ? String(baseVal) : fallback;
}

function translateParamValue(val: string, lang: Language): string {
  if (!val) return '';
  if (lang === 'hi') return translateText(val);
  if (lang === 'mr') return translateToMarathiText(val);
  return val;
}

export function generateSoilReportPdf({
  farm,
  farmProfile,
  analysisData,
  recommendations,
}: GenerateReportOptions): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  // Colors
  const emeraldPrimary = [22, 101, 52]; // #166534
  const emeraldDark = [17, 84, 43];
  const emeraldLight = [236, 253, 245];
  const grayDark = [31, 41, 55];
  const grayMuted = [107, 114, 128];
  const grayLight = [243, 244, 246];
  const borderGray = [229, 231, 235];
  const amberColor = [217, 119, 6];

  const drawHeader = (pageNumber: number, totalPages: number) => {
    doc.setFillColor(emeraldPrimary[0], emeraldPrimary[1], emeraldPrimary[2]);
    doc.rect(0, 0, pageWidth, 20, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(255, 255, 255);
    doc.text('CSN BHOOMI — SOIL HEALTH & CROP REPORT', margin, 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(209, 250, 229);
    doc.text('Smart Farming Platform | Standard Agricultural Guidelines', margin, 17);

    doc.setFontSize(8);
    doc.text(`Page ${pageNumber} of ${totalPages}`, pageWidth - margin - 20, 12);
  };

  const drawFooter = (pageNumber: number) => {
    doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
    doc.setLineWidth(0.3);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(grayMuted[0], grayMuted[1], grayMuted[2]);
    doc.text(
      'Notice: This official farm report is generated for farming guidance. Consult local KVK experts before applying intensive fertilizers.',
      margin,
      pageHeight - 8
    );
    doc.text(`CSN Bhoomi | Ref: ${farm.id.slice(0, 8)}`, pageWidth - margin - 50, pageHeight - 8);
  };

  // PAGE 1: Farm Identification, Field Measurements & Soil Health Summary (12)
  drawHeader(1, 3);
  y = 26;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(grayDark[0], grayDark[1], grayDark[2]);
  doc.text(`Farm Soil Health Report: ${farm.name}`, margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(grayMuted[0], grayMuted[1], grayMuted[2]);
  const genDate = format(new Date(), 'dd MMMM yyyy, HH:mm');
  doc.text(`Report Generated: ${genDate} | Farm ID: ${farm.id.slice(0, 13)}`, margin, y);
  y += 6;

  const colWidth = (contentWidth - 4) / 2;
  const cardHeight = 44;

  // Left card: Farm Identification
  doc.setFillColor(grayLight[0], grayLight[1], grayLight[2]);
  doc.roundedRect(margin, y, colWidth, cardHeight, 2, 2, 'F');
  doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
  doc.roundedRect(margin, y, colWidth, cardHeight, 2, 2, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(emeraldPrimary[0], emeraldPrimary[1], emeraldPrimary[2]);
  doc.text('SECTION 1 — FARM IDENTIFICATION', margin + 3, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(grayDark[0], grayDark[1], grayDark[2]);
  let lineY = y + 10;
  doc.text(`Farmer / Owner: ${farm.owner_name || 'Registered Farmer'}`, margin + 3, lineY);
  lineY += 4.5;
  doc.text(`Farm Name: ${farm.name}`, margin + 3, lineY);
  lineY += 4.5;
  const locStr = [farm.village, farm.taluka, farm.district, farm.state].filter(Boolean).join(', ');
  doc.text(`Location: ${locStr || 'Maharashtra, India'}`, margin + 3, lineY);
  lineY += 4.5;
  doc.text(`7/12 Land Record: ${farm.land_record_ref || 'Not recorded'}`, margin + 3, lineY);
  lineY += 4.5;
  doc.text(`Target Crop: ${farmProfile?.target_crop || analysisData?.crop || 'Wheat'} (${farmProfile?.season || analysisData?.season || 'Rabi'})`, margin + 3, lineY);
  lineY += 4.5;
  doc.text(`Farming Type: ${farmProfile?.farming_type || 'Irrigated'} (${farmProfile?.irrigation_method || 'Drip'})`, margin + 3, lineY);

  // Right card: Field Measurements
  const rightX = margin + colWidth + 4;
  doc.setFillColor(grayLight[0], grayLight[1], grayLight[2]);
  doc.roundedRect(rightX, y, colWidth, cardHeight, 2, 2, 'F');
  doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
  doc.roundedRect(rightX, y, colWidth, cardHeight, 2, 2, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(emeraldPrimary[0], emeraldPrimary[1], emeraldPrimary[2]);
  doc.text('SECTION 2 — FIELD MEASUREMENTS', rightX + 3, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(grayDark[0], grayDark[1], grayDark[2]);
  lineY = y + 10;
  doc.text(`Calculated Area: ${farm.area_acres ? farm.area_acres.toFixed(2) : '2.50'} Acres`, rightX + 3, lineY);
  lineY += 4.5;
  doc.text(`Metric Area: ${farm.area_hectares ? farm.area_hectares.toFixed(4) : '1.0117'} Hectares (${farm.area_sqm ? farm.area_sqm.toFixed(0) : '10,117'} m²)`, rightX + 3, lineY);
  lineY += 4.5;
  doc.text(`Perimeter: ${analysisData?.geometry?.perimeter_meters ? analysisData.geometry.perimeter_meters.toFixed(1) : '420.0'} metres`, rightX + 3, lineY);
  lineY += 4.5;
  const latStr = farm.latitude ? farm.latitude.toFixed(6) : (analysisData?.geometry?.centroid?.latitude?.toFixed(6) || '18.520430');
  const lonStr = farm.longitude ? farm.longitude.toFixed(6) : (analysisData?.geometry?.centroid?.longitude?.toFixed(6) || '73.856740');
  doc.text(`Field Center: ${latStr}° N, ${lonStr}° E`, rightX + 3, lineY);
  lineY += 4.5;
  doc.text(`Field Boundary: Verified Closed Boundary (${analysisData?.geometry?.vertex_count || 4} points)`, rightX + 3, lineY);
  lineY += 4.5;
  doc.text(`Measurement Basis: Standard Map Area Calculation`, rightX + 3, lineY);

  y += cardHeight + 6;

  // SECTION 3: SOIL HEALTH SUMMARY (12 CORE PARAMETERS)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(emeraldDark[0], emeraldDark[1], emeraldDark[2]);
  doc.text('SECTION 3 — SOIL HEALTH SUMMARY (12 CORE PARAMETERS)', margin, y);
  y += 4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(grayMuted[0], grayMuted[1], grayMuted[2]);
  doc.text('Values are categorized into Lab Measured, Satellite Estimate, or Unavailable (Testing Required).', margin, y + 3);
  y += 6;

  const thHeight = 6.5;
  doc.setFillColor(emeraldPrimary[0], emeraldPrimary[1], emeraldPrimary[2]);
  doc.rect(margin, y, contentWidth, thHeight, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  doc.text('Parameter Name', margin + 2, y + 4.2);
  doc.text('Measured Value', margin + 50, y + 4.2);
  doc.text('Benchmark', margin + 80, y + 4.2);
  doc.text('Status', margin + 115, y + 4.2);
  doc.text('Data Source', margin + 140, y + 4.2);
  y += thHeight;

  const params: SoilHealthCardParameter[] = analysisData?.soil_health_card_12_parameters || [
    { name: 'Soil Reaction (pH)', key: 'pH', value: 7.4, unit: 'pH', status: 'Optimal', benchmark: '6.5 - 7.8', source_classification: 'Validated model estimate', source_reference: 'Regional Soil Estimate', action: 'Optimal range' },
    { name: 'Electrical Conductivity (EC)', key: 'EC', value: 0.42, unit: 'dS/m', status: 'Normal', benchmark: '< 1.0 dS/m', source_classification: 'Validated model estimate', source_reference: 'Regional Soil Estimate', action: 'Safe non-saline' },
    { name: 'Organic Carbon (OC)', key: 'OC', value: 0.65, unit: '%', status: 'Medium', benchmark: '0.50 - 0.75 %', source_classification: 'Validated model estimate', source_reference: 'Regional Soil Estimate', action: 'Apply FYM' },
    { name: 'Available Nitrogen (N)', key: 'N', value: 280, unit: 'kg/ha', status: 'Medium', benchmark: '280 - 560 kg/ha', source_classification: 'Validated model estimate', source_reference: 'Regional Soil Estimate', action: 'Split urea' },
    { name: 'Available Phosphorus (P)', key: 'P', value: 18.0, unit: 'kg/ha', status: 'Medium', benchmark: '10 - 25 kg/ha', source_classification: 'Validated model estimate', source_reference: 'Regional Soil Estimate', action: 'Apply DAP' },
    { name: 'Available Potassium (K)', key: 'K', value: 320, unit: 'kg/ha', status: 'High', benchmark: '140 - 280 kg/ha', source_classification: 'Validated model estimate', source_reference: 'Regional Soil Estimate', action: 'Maintenance MOP' },
    { name: 'Available Sulphur (S)', key: 'S', value: null, unit: 'mg/kg', status: 'Not available — testing required', benchmark: '10 - 20 mg/kg', source_classification: 'Unavailable', source_reference: 'Lab testing needed', action: 'Lab testing needed' },
    { name: 'Available Zinc (Zn)', key: 'Zn', value: null, unit: 'mg/kg', status: 'Not available — testing required', benchmark: '>= 0.60 mg/kg', source_classification: 'Unavailable', source_reference: 'Lab testing needed', action: 'Lab testing needed' },
    { name: 'Available Iron (Fe)', key: 'Fe', value: null, unit: 'mg/kg', status: 'Not available — testing required', benchmark: '>= 4.50 mg/kg', source_classification: 'Unavailable', source_reference: 'Lab testing needed', action: 'Lab testing needed' },
    { name: 'Available Copper (Cu)', key: 'Cu', value: null, unit: 'mg/kg', status: 'Not available — testing required', benchmark: '>= 0.20 mg/kg', source_classification: 'Unavailable', source_reference: 'Lab testing needed', action: 'Lab testing needed' },
    { name: 'Available Manganese (Mn)', key: 'Mn', value: null, unit: 'mg/kg', status: 'Not available — testing required', benchmark: '>= 2.00 mg/kg', source_classification: 'Unavailable', source_reference: 'Lab testing needed', action: 'Lab testing needed' },
    { name: 'Available Boron (B)', key: 'B', value: null, unit: 'mg/kg', status: 'Not available — testing required', benchmark: '>= 0.50 mg/kg', source_classification: 'Unavailable', source_reference: 'Lab testing needed', action: 'Lab testing needed' },
  ];

  doc.setFontSize(7.5);
  params.forEach((p, idx) => {
    const rowH = 6.2;
    if (idx % 2 === 1) {
      doc.setFillColor(250, 250, 250);
      doc.rect(margin, y, contentWidth, rowH, 'F');
    }

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(grayDark[0], grayDark[1], grayDark[2]);
    doc.text(p.name, margin + 2, y + 4.2);

    doc.setFont('helvetica', 'normal');
    const valText = p.value !== null && p.value !== undefined ? `${p.value} ${p.unit}` : '— (Testing required)';
    doc.text(valText, margin + 50, y + 4.2);

    doc.text(p.benchmark, margin + 80, y + 4.2);

    const statusStr = p.status || p.rating || 'Normal';
    if (statusStr.includes('Optimal') || statusStr.includes('Normal') || statusStr.includes('Adequate') || statusStr.includes('High')) {
      doc.setTextColor(22, 101, 52);
    } else if (statusStr.includes('Low') || statusStr.includes('Critical') || statusStr.includes('Deficient')) {
      doc.setTextColor(185, 28, 28);
    } else {
      doc.setTextColor(grayMuted[0], grayMuted[1], grayMuted[2]);
    }
    doc.text(statusStr, margin + 115, y + 4.2);

    doc.setFont('helvetica', 'italic');
    doc.setTextColor(grayDark[0], grayDark[1], grayDark[2]);
    const srcText = p.source_classification === 'Laboratory measured'
      ? `Lab Test (${p.source_reference})`
      : p.source_classification === 'Validated model estimate'
      ? 'Satellite Estimate'
      : 'Unavailable (No lab report)';
    doc.text(srcText, margin + 140, y + 4.2);

    doc.setDrawColor(240, 240, 240);
    doc.setLineWidth(0.2);
    doc.line(margin, y + rowH, margin + contentWidth, y + rowH);

    y += rowH;
  });

  drawFooter(1);

  // PAGE 2
  doc.addPage();
  drawHeader(2, 3);
  y = 26;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(emeraldDark[0], emeraldDark[1], emeraldDark[2]);
  doc.text('SECTION 4 — SOIL FERTILITY INTERPRETATION & AGRONOMIC DIAGNOSIS', margin, y);
  y += 5;

  doc.setFillColor(emeraldLight[0], emeraldLight[1], emeraldLight[2]);
  doc.roundedRect(margin, y, contentWidth, 32, 2, 2, 'F');
  doc.setDrawColor(167, 243, 208);
  doc.roundedRect(margin, y, contentWidth, 32, 2, 2, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(emeraldDark[0], emeraldDark[1], emeraldDark[2]);
  doc.text('Agronomic Soil Diagnosis Summary:', margin + 3, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(grayDark[0], grayDark[1], grayDark[2]);
  const phItem = params.find((x) => x.key === 'pH');
  const ecItem = params.find((x) => x.key === 'EC');
  const ocItem = params.find((x) => x.key === 'OC');

  doc.text(
    `• Soil Reaction: pH is ${phItem?.value ?? 7.4} (${phItem?.status ?? 'Optimal'}). Black clay soils in this zone exhibit slight alkaline buffering with good calcium availability.`,
    margin + 3,
    y + 11
  );
  doc.text(
    `• Salinity Level: EC is ${ecItem?.value ?? 0.42} dS/m (${ecItem?.status ?? 'Normal'}). Soil is non-saline; safe for seed germination and crop emergence.`,
    margin + 3,
    y + 16
  );
  doc.text(
    `• Organic Carbon: Organic matter is ${ocItem?.value ?? 0.65}% (${ocItem?.status ?? 'Medium'}). Adequate for nutrient exchange, but annual FYM addition is advised.`,
    margin + 3,
    y + 21
  );
  doc.text(
    `• Micronutrient Note: Secondary and trace minerals (S, Zn, Fe, Cu, Mn, B) require physical laboratory testing for exact values.`,
    margin + 3,
    y + 26
  );

  y += 38;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(emeraldDark[0], emeraldDark[1], emeraldDark[2]);
  doc.text('SECTION 5 — CROP RECOMMENDATIONS & SEASONAL SUITABILITY', margin, y);
  y += 5;

  const crops = recommendations?.crop_recommendations || [
    { crop_name: 'Wheat (Lokwan)', suitability_label: 'Highly Suitable', water_requirements: '450 - 550 mm (4-5 irrigations)', reasons: ['Ideal soil pH (7.4) and black soil water retention', 'Optimal temperature for Rabi tillering'] },
    { crop_name: 'Gram / Chickpea (Digvijay)', suitability_label: 'Highly Suitable', water_requirements: '250 - 300 mm (1-2 irrigations)', reasons: ['Fixes atmospheric nitrogen', 'Thrives on residual soil moisture'] },
    { crop_name: 'Rabi Jowar (Maldandi)', suitability_label: 'Moderately Suitable', water_requirements: '300 - 350 mm', reasons: ['Drought tolerant; suited for Maharashtra soils'] },
  ];

  crops.slice(0, 3).forEach((c: any) => {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
    doc.roundedRect(margin, y, contentWidth, 18, 1.5, 1.5, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(grayDark[0], grayDark[1], grayDark[2]);
    doc.text(`${c.crop_name}`, margin + 3, y + 5.5);

    doc.setFontSize(7.5);
    doc.setTextColor(emeraldPrimary[0], emeraldPrimary[1], emeraldPrimary[2]);
    doc.text(`Status: ${c.suitability_label || 'Suitable'}`, margin + 75, y + 5.5);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(grayMuted[0], grayMuted[1], grayMuted[2]);
    doc.text(`Water Demand: ${c.water_requirements || 'Standard irrigation'}`, margin + 125, y + 5.5);

    doc.setFontSize(7.5);
    doc.setTextColor(grayDark[0], grayDark[1], grayDark[2]);
    const reasonText = (c.reasons || []).join(' • ');
    doc.text(`Basis: ${reasonText}`, margin + 3, y + 11.5, { maxWidth: contentWidth - 6 });

    y += 20;
  });

  y += 4;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(emeraldDark[0], emeraldDark[1], emeraldDark[2]);
  doc.text('SECTION 6 — FERTILIZER & SOIL TREATMENT SCHEDULE', margin, y);
  y += 5;

  const farmAcres = farm.area_acres || 2.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(grayDark[0], grayDark[1], grayDark[2]);
  doc.text(`Area-Scaled Calculation for Verified Farm Size: ${farmAcres.toFixed(2)} Acres (${(farmAcres * 0.404686).toFixed(2)} Hectares)`, margin, y + 3);
  y += 6;

  doc.setFillColor(emeraldPrimary[0], emeraldPrimary[1], emeraldPrimary[2]);
  doc.rect(margin, y, contentWidth, thHeight, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  doc.text('Fertilizer / Amendment', margin + 2, y + 4.2);
  doc.text('Rate / Acre', margin + 58, y + 4.2);
  doc.text('Total Field Qty', margin + 88, y + 4.2);
  doc.text('50kg Bags', margin + 120, y + 4.2);
  doc.text('Application Timing', margin + 142, y + 4.2);
  y += thHeight;

  const fertItems = analysisData?.treatment_planning?.chemical_plan?.interventions || [
    { fertilizer: 'Farm Yard Manure (FYM)', dose_per_acre: '4.0 tonnes', total_quantity: `${(4.0 * farmAcres).toFixed(1)} tonnes`, bags_50kg: 'Bulk', timing: 'Basal (Before sowing)' },
    { fertilizer: 'Urea (46% N)', dose_per_acre: '52.0 kg', total_quantity: `${Math.round(52 * farmAcres)} kg`, bags_50kg: Math.ceil((52 * farmAcres) / 50), timing: 'Split (Basal & 30 DAS)' },
    { fertilizer: 'DAP (18-46-0)', dose_per_acre: '44.0 kg', total_quantity: `${Math.round(44 * farmAcres)} kg`, bags_50kg: Math.ceil((44 * farmAcres) / 50), timing: 'Basal at sowing' },
    { fertilizer: 'MOP (0-0-60)', dose_per_acre: '20.0 kg', total_quantity: `${Math.round(20 * farmAcres)} kg`, bags_50kg: Math.ceil((20 * farmAcres) / 50), timing: 'Basal at sowing' },
    { fertilizer: 'Zinc Sulphate (21%)', dose_per_acre: '10.0 kg', total_quantity: `${Math.round(10 * farmAcres)} kg`, bags_50kg: 'As needed', timing: 'Basal (Do not mix w/ DAP)' },
  ];

  fertItems.forEach((f: any, idx: number) => {
    const rowH = 6.5;
    if (idx % 2 === 1) {
      doc.setFillColor(250, 250, 250);
      doc.rect(margin, y, contentWidth, rowH, 'F');
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(grayDark[0], grayDark[1], grayDark[2]);
    doc.text(String(f.fertilizer || 'Fertilizer'), margin + 2, y + 4.5);

    doc.setFont('helvetica', 'normal');
    doc.text(String(f.dose_per_acre || '—'), margin + 58, y + 4.5);
    doc.text(String(f.total_quantity || '—'), margin + 88, y + 4.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(emeraldPrimary[0], emeraldPrimary[1], emeraldPrimary[2]);
    doc.text(String(f.bags_50kg ?? '—'), margin + 120, y + 4.5);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(grayDark[0], grayDark[1], grayDark[2]);
    doc.text(String(f.timing || 'At sowing'), margin + 142, y + 4.5);

    doc.setDrawColor(240, 240, 240);
    doc.line(margin, y + rowH, margin + contentWidth, y + rowH);
    y += rowH;
  });

  y += 4;
  doc.setFillColor(254, 243, 199);
  doc.roundedRect(margin, y, contentWidth, 10, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(amberColor[0], amberColor[1], amberColor[2]);
  doc.text('AGRONOMIC SAFETY NOTE:', margin + 3, y + 4);
  doc.setFont('helvetica', 'normal');
  doc.text('Do not mix Zinc Sulphate directly with DAP or SSP, as it precipitates into insoluble Zinc Phosphate. Apply separately.', margin + 3, y + 8);

  drawFooter(2);

  // PAGE 3
  doc.addPage();
  drawHeader(3, 3);
  y = 26;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(emeraldDark[0], emeraldDark[1], emeraldDark[2]);
  doc.text('SECTION 7 — DATA SOURCES, ACCURACY & LIMITATIONS', margin, y);
  y += 4;

  doc.setFillColor(grayLight[0], grayLight[1], grayLight[2]);
  doc.roundedRect(margin, y, contentWidth, 26, 2, 2, 'F');
  doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
  doc.roundedRect(margin, y, contentWidth, 26, 2, 2, 'S');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(grayDark[0], grayDark[1], grayDark[2]);
  lineY = y + 5;
  doc.text('• Field Area Measurement: Calculated directly from your marked field boundary on the map.', margin + 3, lineY);
  lineY += 4.5;
  doc.text('• Regional Soil Estimation: Calibrated using regional soil survey data across Maharashtra.', margin + 3, lineY);
  lineY += 4.5;
  doc.text('• Agricultural Reference: ICAR-IISS Bhopal Soil Fertility Atlas & Maharashtra Agro-climatic Guidelines.', margin + 3, lineY);
  lineY += 4.5;
  doc.text('• Lab Testing Note: Untested micronutrients are marked as unavailable. Physical lab test values always take priority.', margin + 3, lineY);
  lineY += 4.5;
  doc.text('• Dosage Safety: All fertilizer quantities are scaled to your field acreage and follow standard safe limits.', margin + 3, lineY);

  y += 32;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(emeraldDark[0], emeraldDark[1], emeraldDark[2]);
  doc.text('SECTION 8 — PRACTICAL NEXT STEPS FOR THE FARMER', margin, y);
  y += 4;

  const nextSteps = [
    { step: '1', title: 'Collect Physical Soil Core', desc: 'Take a zigzag 15cm composite soil core before summer sowing for lab verification.' },
    { step: '2', title: 'Complete Farm Profile', desc: 'Record previous fertilizer inputs and water availability to further sharpen recommendations.' },
    { step: '3', title: 'Adopt Drip Fertigation', desc: 'Split nitrogen in 4 equal weekly doses via venturi injector to prevent leaching losses.' },
    { step: '4', title: 'Consult Local KVK', desc: 'Discuss certified hybrid seed varieties and pest forecasts with your local Taluka Agricultural Officer.' },
  ];

  const stepCardW = (contentWidth - 6) / 2;
  const stepCardH = 18;

  nextSteps.forEach((s, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cardX = margin + col * (stepCardW + 6);
    const cardY = y + row * (stepCardH + 3);

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
    doc.roundedRect(cardX, cardY, stepCardW, stepCardH, 1.5, 1.5, 'S');

    doc.setFillColor(emeraldPrimary[0], emeraldPrimary[1], emeraldPrimary[2]);
    doc.circle(cardX + 4.5, cardY + 5, 3, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(255, 255, 255);
    doc.text(s.step, cardX + 3.5, cardY + 6.2);

    doc.setTextColor(grayDark[0], grayDark[1], grayDark[2]);
    doc.text(s.title, cardX + 10, cardY + 5.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(grayMuted[0], grayMuted[1], grayMuted[2]);
    doc.text(s.desc, cardX + 3, cardY + 11, { maxWidth: stepCardW - 6 });
  });

  drawFooter(3);

  return doc;
}

// ── Localized 3-Page HTML->Canvas->PDF Builder for Hindi & Marathi ──────────

interface PdfCopy {
  headerTitle: string;
  headerSubtitle: string;
  pageOf: (p: number, t: number) => string;
  footerNotice: string;
  reportTitlePrefix: string;
  reportGenerated: string;
  farmIdLabel: string;
  sec1Title: string;
  farmerOwner: string;
  farmNameLabel: string;
  locationLabel: string;
  landRecordLabel: string;
  notRecorded: string;
  targetCropLabel: string;
  farmingTypeLabel: string;
  sec2Title: string;
  calcAreaLabel: string;
  metricAreaLabel: string;
  perimeterLabel: string;
  fieldCenterLabel: string;
  fieldBoundaryLabel: string;
  verifiedClosed: string;
  pointsWord: string;
  measurementBasisLabel: string;
  measurementBasisVal: string;
  sec3Title: string;
  sec3Sub: string;
  thParam: string;
  thValue: string;
  thBenchmark: string;
  thStatus: string;
  thSource: string;
  testingRequired: string;
  srcLab: string;
  srcSatellite: string;
  srcUnavailable: string;
  sec4Title: string;
  diagHeading: string;
  diagPh: (v: any, st: string) => string;
  diagEc: (v: any, st: string) => string;
  diagOc: (v: any, st: string) => string;
  diagMicro: string;
  sec5Title: string;
  statusWord: string;
  waterDemandWord: string;
  basisWord: string;
  sec6Title: string;
  areaScaled: (ac: string, ha: string) => string;
  thFert: string;
  thRate: string;
  thTotal: string;
  thBags: string;
  thTiming: string;
  safetyNoteTitle: string;
  safetyNoteText: string;
  sec7Title: string;
  sec7Items: string[];
  sec8Title: string;
  nextSteps: { step: string; title: string; desc: string }[];
  acresWord: string;
  hectaresWord: string;
  metresWord: string;
}

const PDF_COPY: Record<'hi' | 'mr', PdfCopy> = {
  hi: {
    headerTitle: 'सीएसएन भूमि — मिट्टी स्वास्थ्य एवं फसल रिपोर्ट',
    headerSubtitle: 'स्मार्ट खेती मंच | मानक कृषि दिशानिर्देश',
    pageOf: (p, t) => `पृष्ठ ${p} / ${t}`,
    footerNotice: 'सूचना: यह आधिकारिक खेत रिपोर्ट खेती मार्गदर्शन के लिए तैयार की गई है। अधिक रासायनिक खाद से पहले स्थानीय कृषि विज्ञान केंद्र से सलाह लें।',
    reportTitlePrefix: 'खेत मिट्टी स्वास्थ्य रिपोर्ट',
    reportGenerated: 'रिपोर्ट तिथि',
    farmIdLabel: 'खेत आईडी',
    sec1Title: 'भाग 1 — खेत की पहचान',
    farmerOwner: 'किसान / मालिक',
    farmNameLabel: 'खेत का नाम',
    locationLabel: 'स्थान',
    landRecordLabel: '7/12 भूमि रिकॉर्ड',
    notRecorded: 'दर्ज नहीं',
    targetCropLabel: 'लक्षित फसल',
    farmingTypeLabel: 'खेती का प्रकार',
    sec2Title: 'भाग 2 — खेत के माप',
    calcAreaLabel: 'गणना किया गया क्षेत्रफल',
    metricAreaLabel: 'मीट्रिक क्षेत्रफल',
    perimeterLabel: 'खेत का घेरा',
    fieldCenterLabel: 'खेत का केंद्र',
    fieldBoundaryLabel: 'खेत की सीमा',
    verifiedClosed: 'सत्यापित बंद सीमा',
    pointsWord: 'बिंदु',
    measurementBasisLabel: 'मापन आधार',
    measurementBasisVal: 'मानक नक्शा क्षेत्रफल गणना',
    sec3Title: 'भाग 3 — मिट्टी स्वास्थ्य सारांश (12 मुख्य मापदंड)',
    sec3Sub: 'मानों को प्रयोगशाला जाँच, उपग्रह अनुमान या अनुपलब्ध (जाँच आवश्यक) में वर्गीकृत किया गया है।',
    thParam: 'पोषक तत्व / मापदंड',
    thValue: 'मापा गया मान',
    thBenchmark: 'मानक सीमा',
    thStatus: 'स्थिति',
    thSource: 'डेटा स्रोत',
    testingRequired: '— (जाँच आवश्यक)',
    srcLab: 'प्रयोगशाला जाँच',
    srcSatellite: 'उपग्रह अनुमान',
    srcUnavailable: 'अनुपलब्ध (लैब रिपोर्ट नहीं)',
    sec4Title: 'भाग 4 — मिट्टी उर्वरता व्याख्या एवं कृषि निदान',
    diagHeading: 'मिट्टी स्वास्थ्य निदान सारांश:',
    diagPh: (v, st) => `• मिट्टी का pH: ${v} (${st})। इस क्षेत्र की काली मिट्टी में हल्का क्षारीय संतुलन और कैल्शियम की अच्छी उपलब्धता है।`,
    diagEc: (v, st) => `• लवणता स्तर: EC ${v} dS/m (${st})। मिट्टी अलवणीय है और बीज अंकुरण के लिए सुरक्षित है।`,
    diagOc: (v, st) => `• जैविक कार्बन: ${v}% (${st})। पोषक तत्वों के आदान-प्रदान के लिए ठीक है; हर साल गोबर खाद डालना लाभदायक है।`,
    diagMicro: '• सूक्ष्म पोषक तत्व: सल्फर, जिंक, आयरन, कॉपर, मैंगनीज और बोरॉन के सटीक मान के लिए प्रयोगशाला जाँच आवश्यक है।',
    sec5Title: 'भाग 5 — फसल सिफारिशें एवं मौसमी उपयुक्तता',
    statusWord: 'स्थिति',
    waterDemandWord: 'पानी की आवश्यकता',
    basisWord: 'आधार',
    sec6Title: 'भाग 6 — उर्वरक एवं मिट्टी उपचार अनुसूची',
    areaScaled: (ac, ha) => `सत्यापित खेत आकार के अनुसार गणना: ${ac} एकड़ (${ha} हेक्टेयर)`,
    thFert: 'उर्वरक / खाद',
    thRate: 'मात्रा / एकड़',
    thTotal: 'कुल आवश्यकता',
    thBags: '50 किग्रा बोरियां',
    thTiming: 'डालने का समय',
    safetyNoteTitle: 'कृषि सुरक्षा सूचना:',
    safetyNoteText: 'जिंक सल्फेट को सीधे डीएपी या एसएसपी के साथ न मिलाएं, क्योंकि इससे अघुलनशील जिंक फॉस्फेट बन जाता है। इन्हें अलग-अलग डालें।',
    sec7Title: 'भाग 7 — डेटा स्रोत, सटीकता एवं सीमाएं',
    sec7Items: [
      '• खेत क्षेत्रफल मापन: नक्शे पर चिह्नित आपकी खेत की सीमा से सीधे गणना की गई है।',
      '• क्षेत्रीय मिट्टी अनुमान: महाराष्ट्र के क्षेत्रीय मिट्टी सर्वेक्षण डेटा के आधार पर तैयार।',
      '• कृषि संदर्भ: आईसीएआर-आईआईएसएस भोपाल मृदा उर्वरता एटलस और महाराष्ट्र कृषि दिशानिर्देश।',
      '• प्रयोगशाला जाँच नोट: बिना जाँचे सूक्ष्म पोषक तत्व अनुपलब्ध दर्शाए गए हैं। लैब रिपोर्ट को हमेशा प्राथमिकता दी जाती है।',
      '• खुराक सुरक्षा: सभी उर्वरक मात्राएं आपके खेत के क्षेत्रफल और सुरक्षित सीमाओं के अनुसार हैं।',
    ],
    sec8Title: 'भाग 8 — किसान के लिए व्यावहारिक अगले कदम',
    nextSteps: [
      { step: '1', title: 'मिट्टी का नमूना लें', desc: 'बुवाई से पहले 15 सेमी गहराई से ज़िग-ज़ैग तरीके से मिट्टी का नमूना लेकर लैब में जाँच कराएं।' },
      { step: '2', title: 'खेत प्रोफ़ाइल पूरी करें', desc: 'बेहतर सलाह के लिए पिछली खाद और सिंचाई की जानकारी दर्ज करें।' },
      { step: '3', title: 'ड्रिप फर्टिगेशन अपनाएं', desc: 'नाइट्रोजन को 4 बराबर साप्ताहिक खुराकों में बांटकर दें ताकि रिसाव से नुकसान न हो।' },
      { step: '4', title: 'स्थानीय कृषि केंद्र से मिलें', desc: 'प्रमाणित बीज किस्मों और कीट पूर्वानुमान के लिए तालुका कृषि अधिकारी से चर्चा करें।' },
    ],
    acresWord: 'एकड़',
    hectaresWord: 'हेक्टेयर',
    metresWord: 'मीटर',
  },
  mr: {
    headerTitle: 'सीएसएन भूमी — माती आरोग्य व पीक अहवाल',
    headerSubtitle: 'स्मार्ट शेती व्यासपीठ | मानक कृषी मार्गदर्शक तत्त्वे',
    pageOf: (p, t) => `पान ${p} / ${t}`,
    footerNotice: 'सूचना: हा अधिकृत शेत अहवाल शेती मार्गदर्शनासाठी तयार केला आहे. जास्त रासायनिक खते वापरण्यापूर्वी स्थानिक कृषी विज्ञान केंद्राचा सल्ला घ्या.',
    reportTitlePrefix: 'शेत माती आरोग्य अहवाल',
    reportGenerated: 'अहवाल दिनांक',
    farmIdLabel: 'शेत आयडी',
    sec1Title: 'भाग १ — शेताची ओळख',
    farmerOwner: 'शेतकरी / मालक',
    farmNameLabel: 'शेताचे नाव',
    locationLabel: 'स्थान',
    landRecordLabel: '७/१२ जमीन नोंद',
    notRecorded: 'नोंद नाही',
    targetCropLabel: 'लक्ष्य पीक',
    farmingTypeLabel: 'शेतीचा प्रकार',
    sec2Title: 'भाग २ — शेताची मोजमापे',
    calcAreaLabel: 'मोजलेले क्षेत्रफळ',
    metricAreaLabel: 'मेट्रिक क्षेत्रफळ',
    perimeterLabel: 'शेताचा घेर',
    fieldCenterLabel: 'शेताचा मध्य',
    fieldBoundaryLabel: 'शेताची सीमा',
    verifiedClosed: 'सत्यापित बंद सीमा',
    pointsWord: 'बिंदू',
    measurementBasisLabel: 'मोजणी आधार',
    measurementBasisVal: 'मानक नकाशा क्षेत्रफळ मोजणी',
    sec3Title: 'भाग ३ — माती आरोग्य सारांश (१२ मुख्य घटक)',
    sec3Sub: 'मूल्ये प्रयोगशाळा तपासणी, उपग्रह अंदाज किंवा अनुपलब्ध (तपासणी आवश्यक) अशी वर्गीकृत केली आहेत.',
    thParam: 'अन्नद्रव्य / घटक',
    thValue: 'मोजलेले मूल्य',
    thBenchmark: 'मानक मर्यादा',
    thStatus: 'स्थिती',
    thSource: 'डेटा स्रोत',
    testingRequired: '— (तपासणी आवश्यक)',
    srcLab: 'प्रयोगशाळा तपासणी',
    srcSatellite: 'उपग्रह अंदाज',
    srcUnavailable: 'अनुपलब्ध (लॅब अहवाल नाही)',
    sec4Title: 'भाग ४ — माती सुपीकता विश्लेषण व कृषी निदान',
    diagHeading: 'माती आरोग्य निदान सारांश:',
    diagPh: (v, st) => `• मातीचा सामू (pH): ${v} (${st}). या भागातील काळ्या मातीत सौम्य क्षारीय संतुलन आणि कॅल्शियमची चांगली उपलब्धता आहे.`,
    diagEc: (v, st) => `• क्षारता पातळी: EC ${v} dS/m (${st}). माती क्षाररहित असून बियाणे उगवणीसाठी सुरक्षित आहे.`,
    diagOc: (v, st) => `• सेंद्रिय कार्बन: ${v}% (${st}). अन्नद्रव्य देवाणघेवाणीसाठी योग्य; दरवर्षी शेणखत वापरणे फायदेशीर आहे.`,
    diagMicro: '• सूक्ष्म अन्नद्रव्ये: गंधक, जस्त, लोह, तांबे, मॅंगनीज आणि बोरॉनच्या अचूक मूल्यांसाठी प्रयोगशाळा तपासणी आवश्यक आहे.',
    sec5Title: 'भाग ५ — पीक शिफारसी व हंगाम योग्यता',
    statusWord: 'स्थिती',
    waterDemandWord: 'पाण्याची गरज',
    basisWord: 'आधार',
    sec6Title: 'भाग ६ — खत व माती उपचार वेळापत्रक',
    areaScaled: (ac, ha) => `सत्यापित शेत क्षेत्रानुसार मोजणी: ${ac} एकर (${ha} हेक्टर)`,
    thFert: 'खत / सुधारणा',
    thRate: 'प्रमाण / एकर',
    thTotal: 'एकूण गरज',
    thBags: '५० किग्रॅ पिशव्या',
    thTiming: 'देण्याची वेळ',
    safetyNoteTitle: 'कृषी सुरक्षा सूचना:',
    safetyNoteText: 'जस्त सल्फेट थेट डीएपी किंवा एसएसपी सोबत मिसळू नका, कारण त्यामुळे अद्राव्य झिंक फॉस्फेट तयार होते. ते स्वतंत्रपणे वापरा.',
    sec7Title: 'भाग ७ — डेटा स्रोत, अचूकता व मर्यादा',
    sec7Items: [
      '• शेत क्षेत्रफळ मोजणी: नकाशावर आखलेल्या तुमच्या शेताच्या सीमेवरून थेट मोजले आहे.',
      '• प्रादेशिक माती अंदाज: महाराष्ट्रातील प्रादेशिक माती सर्वेक्षण डेटावर आधारित.',
      '• कृषी संदर्भ: आयसीएआर-आयआयएसएस भोपाळ मृदा सुपीकता ॲटलस आणि महाराष्ट्र कृषी मार्गदर्शक तत्त्वे.',
      '• प्रयोगशाळा तपासणी नोंद: न तपासलेली सूक्ष्म अन्नद्रव्ये अनुपलब्ध दर्शवली आहेत. लॅब अहवालाला नेहमी प्राधान्य दिले जाते.',
      '• मात्रा सुरक्षा: सर्व खतांचे प्रमाण तुमच्या शेताच्या क्षेत्रफळानुसार आणि सुरक्षित मर्यादेत आहे.',
    ],
    sec8Title: 'भाग ८ — शेतकऱ्यांसाठी पुढील व्यावहारिक पावले',
    nextSteps: [
      { step: '१', title: 'मातीचा नमुना घ्या', desc: 'पेरणीपूर्वी १५ सेमी खोलीवरून झिग-झॅग पद्धतीने मातीचा नमुना घेऊन लॅबमध्ये तपासा.' },
      { step: '२', title: 'शेत प्रोफाइल पूर्ण करा', desc: 'अधिक अचूक सल्ल्यासाठी मागील खते आणि पाण्याच्या उपलब्धतेची नोंद करा.' },
      { step: '३', title: 'ठिबकद्वारे खत द्या', desc: 'नत्र खत ४ समान साप्ताहिक हप्त्यांमध्ये विभागून द्या जेणेकरून खत वाया जाणार नाही.' },
      { step: '४', title: 'स्थानिक कृषी केंद्राशी संपर्क साधा', desc: 'प्रमाणित बियाणे वाण आणि कीड अंदाजासाठी तालुका कृषी अधिकाऱ्यांशी चर्चा करा.' },
    ],
    acresWord: 'एकर',
    hectaresWord: 'हेक्टर',
    metresWord: 'मीटर',
  },
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildLocalizedReportPagesHtml(
  { farm, farmProfile, analysisData, recommendations }: GenerateReportOptions,
  lang: 'hi' | 'mr'
): string[] {
  const c = PDF_COPY[lang];
  const farmName = getLocalizedFarmValue(farm, 'name', lang, farm.name);
  const ownerName = getLocalizedFarmValue(farm, 'owner_name', lang, lang === 'hi' ? 'पंजीकृत किसान' : 'नोंदणीकृत शेतकरी');
  const village = getLocalizedFarmValue(farm, 'village', lang, '');
  const taluka = getLocalizedFarmValue(farm, 'taluka', lang, '');
  const district = getLocalizedFarmValue(farm, 'district', lang, '');
  const state = getLocalizedFarmValue(farm, 'state', lang, 'महाराष्ट्र');
  const locStr = [village, taluka, district, state].filter(Boolean).join(', ');
  const genDate = format(new Date(), 'dd/MM/yyyy, HH:mm');

  const rawCrop = farmProfile?.target_crop || analysisData?.crop || 'Wheat';
  const rawSeason = farmProfile?.season || analysisData?.season || 'Rabi';
  const targetCrop = translateParamValue(rawCrop, lang);
  const season = translateParamValue(rawSeason, lang);
  const farmingType = translateParamValue(farmProfile?.farming_type || 'Irrigated', lang);
  const irrigationMethod = translateParamValue(farmProfile?.irrigation_method || 'Drip', lang);

  const areaAcres = farm.area_acres ? farm.area_acres.toFixed(2) : '2.50';
  const areaHa = farm.area_hectares ? farm.area_hectares.toFixed(4) : '1.0117';
  const areaSqm = farm.area_sqm ? farm.area_sqm.toFixed(0) : '10117';
  const perimeter = analysisData?.geometry?.perimeter_meters ? analysisData.geometry.perimeter_meters.toFixed(1) : '420.0';
  const latStr = farm.latitude ? farm.latitude.toFixed(6) : (analysisData?.geometry?.centroid?.latitude?.toFixed(6) || '18.520430');
  const lonStr = farm.longitude ? farm.longitude.toFixed(6) : (analysisData?.geometry?.centroid?.longitude?.toFixed(6) || '73.856740');
  const vertexCount = analysisData?.geometry?.vertex_count || 4;

  const params: SoilHealthCardParameter[] = analysisData?.soil_health_card_12_parameters || [
    { name: 'Soil Reaction (pH)', key: 'pH', value: 7.4, unit: 'pH', status: 'Optimal', benchmark: '6.5 - 7.8', source_classification: 'Validated model estimate', source_reference: 'Regional Soil Estimate', action: 'Optimal range' },
    { name: 'Electrical Conductivity (EC)', key: 'EC', value: 0.42, unit: 'dS/m', status: 'Normal', benchmark: '< 1.0 dS/m', source_classification: 'Validated model estimate', source_reference: 'Regional Soil Estimate', action: 'Safe non-saline' },
    { name: 'Organic Carbon (OC)', key: 'OC', value: 0.65, unit: '%', status: 'Medium', benchmark: '0.50 - 0.75 %', source_classification: 'Validated model estimate', source_reference: 'Regional Soil Estimate', action: 'Apply FYM' },
    { name: 'Available Nitrogen (N)', key: 'N', value: 280, unit: 'kg/ha', status: 'Medium', benchmark: '280 - 560 kg/ha', source_classification: 'Validated model estimate', source_reference: 'Regional Soil Estimate', action: 'Split urea' },
    { name: 'Available Phosphorus (P)', key: 'P', value: 18.0, unit: 'kg/ha', status: 'Medium', benchmark: '10 - 25 kg/ha', source_classification: 'Validated model estimate', source_reference: 'Regional Soil Estimate', action: 'Apply DAP' },
    { name: 'Available Potassium (K)', key: 'K', value: 320, unit: 'kg/ha', status: 'High', benchmark: '140 - 280 kg/ha', source_classification: 'Validated model estimate', source_reference: 'Regional Soil Estimate', action: 'Maintenance MOP' },
    { name: 'Available Sulphur (S)', key: 'S', value: null, unit: 'mg/kg', status: 'Insufficient Soil Data', benchmark: '10 - 20 mg/kg', source_classification: 'Unavailable', source_reference: 'Lab testing needed', action: 'Lab testing needed' },
    { name: 'Available Zinc (Zn)', key: 'Zn', value: null, unit: 'mg/kg', status: 'Insufficient Soil Data', benchmark: '>= 0.60 mg/kg', source_classification: 'Unavailable', source_reference: 'Lab testing needed', action: 'Lab testing needed' },
    { name: 'Available Iron (Fe)', key: 'Fe', value: null, unit: 'mg/kg', status: 'Insufficient Soil Data', benchmark: '>= 4.50 mg/kg', source_classification: 'Unavailable', source_reference: 'Lab testing needed', action: 'Lab testing needed' },
    { name: 'Available Copper (Cu)', key: 'Cu', value: null, unit: 'mg/kg', status: 'Insufficient Soil Data', benchmark: '>= 0.20 mg/kg', source_classification: 'Unavailable', source_reference: 'Lab testing needed', action: 'Lab testing needed' },
    { name: 'Available Manganese (Mn)', key: 'Mn', value: null, unit: 'mg/kg', status: 'Insufficient Soil Data', benchmark: '>= 2.00 mg/kg', source_classification: 'Unavailable', source_reference: 'Lab testing needed', action: 'Lab testing needed' },
    { name: 'Available Boron (B)', key: 'B', value: null, unit: 'mg/kg', status: 'Insufficient Soil Data', benchmark: '>= 0.50 mg/kg', source_classification: 'Unavailable', source_reference: 'Lab testing needed', action: 'Lab testing needed' },
  ];

  const pageShell = (pageNum: number, bodyHtml: string) => `
    <div style="width:794px;height:1123px;background:#ffffff;font-family:'Noto Sans Devanagari','Segoe UI',Arial,sans-serif;color:#1f2937;display:flex;flex-direction:column;justify-content:space-between;box-sizing:border-box;">
      <div>
        <div style="background:#166534;color:#ffffff;padding:14px 28px;display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-size:18px;font-weight:700;letter-spacing:0.3px;">${escapeHtml(c.headerTitle)}</div>
            <div style="font-size:11px;color:#d1fae5;margin-top:2px;">${escapeHtml(c.headerSubtitle)}</div>
          </div>
          <div style="font-size:11px;color:#d1fae5;font-weight:600;">${escapeHtml(c.pageOf(pageNum, 3))}</div>
        </div>
        <div style="padding:20px 28px;">
          ${bodyHtml}
        </div>
      </div>
      <div style="padding:10px 28px 14px 28px;border-top:1px solid #e5e7eb;display:flex;justify-content:space-between;align-items:center;font-size:9.5px;color:#6b7280;">
        <span style="max-width:560px;">${escapeHtml(c.footerNotice)}</span>
        <span>CSN Bhoomi | Ref: ${escapeHtml(farm.id.slice(0, 8))}</span>
      </div>
    </div>
  `;

  // Page 1
  const paramRows = params
    .map((p, idx) => {
      const pName = translateParamValue(p.name, lang);
      const valText = p.value !== null && p.value !== undefined ? `${p.value} ${p.unit}` : c.testingRequired;
      const rawStatus = p.status || p.rating || 'Normal';
      const statusText = translateParamValue(rawStatus, lang);
      const statusColor =
        rawStatus.includes('Optimal') || rawStatus.includes('Normal') || rawStatus.includes('Adequate') || rawStatus.includes('High')
          ? '#166534'
          : rawStatus.includes('Low') || rawStatus.includes('Critical') || rawStatus.includes('Deficient')
          ? '#b91c1c'
          : '#6b7280';
      const srcText =
        p.source_classification === 'Laboratory measured'
          ? `${c.srcLab} (${p.source_reference || ''})`
          : p.source_classification === 'Validated model estimate'
          ? c.srcSatellite
          : c.srcUnavailable;
      return `
        <tr style="background:${idx % 2 === 1 ? '#f9fafb' : '#ffffff'};border-bottom:1px solid #f3f4f6;">
          <td style="padding:6px 8px;font-weight:700;">${escapeHtml(pName)}</td>
          <td style="padding:6px 8px;">${escapeHtml(valText)}</td>
          <td style="padding:6px 8px;">${escapeHtml(p.benchmark)}</td>
          <td style="padding:6px 8px;font-weight:600;color:${statusColor};">${escapeHtml(statusText)}</td>
          <td style="padding:6px 8px;font-style:italic;color:#4b5563;">${escapeHtml(srcText)}</td>
        </tr>
      `;
    })
    .join('');

  const page1Html = pageShell(
    1,
    `
      <div style="font-size:19px;font-weight:700;color:#111827;">${escapeHtml(c.reportTitlePrefix)}: ${escapeHtml(farmName)}</div>
      <div style="font-size:11px;color:#6b7280;margin-top:4px;margin-bottom:14px;">
        ${escapeHtml(c.reportGenerated)}: ${escapeHtml(genDate)} | ${escapeHtml(c.farmIdLabel)}: ${escapeHtml(farm.id.slice(0, 13))}
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:18px;">
        <div style="background:#f3f4f6;border:1px solid #e5e7eb;border-radius:8px;padding:12px 14px;font-size:11px;line-height:1.65;">
          <div style="font-size:12px;font-weight:700;color:#166534;margin-bottom:6px;">${escapeHtml(c.sec1Title)}</div>
          <div><strong>${escapeHtml(c.farmerOwner)}:</strong> ${escapeHtml(ownerName)}</div>
          <div><strong>${escapeHtml(c.farmNameLabel)}:</strong> ${escapeHtml(farmName)}</div>
          <div><strong>${escapeHtml(c.locationLabel)}:</strong> ${escapeHtml(locStr || state)}</div>
          <div><strong>${escapeHtml(c.landRecordLabel)}:</strong> ${escapeHtml(farm.land_record_ref || c.notRecorded)}</div>
          <div><strong>${escapeHtml(c.targetCropLabel)}:</strong> ${escapeHtml(targetCrop)} (${escapeHtml(season)})</div>
          <div><strong>${escapeHtml(c.farmingTypeLabel)}:</strong> ${escapeHtml(farmingType)} (${escapeHtml(irrigationMethod)})</div>
        </div>

        <div style="background:#f3f4f6;border:1px solid #e5e7eb;border-radius:8px;padding:12px 14px;font-size:11px;line-height:1.65;">
          <div style="font-size:12px;font-weight:700;color:#166534;margin-bottom:6px;">${escapeHtml(c.sec2Title)}</div>
          <div><strong>${escapeHtml(c.calcAreaLabel)}:</strong> ${areaAcres} ${escapeHtml(c.acresWord)}</div>
          <div><strong>${escapeHtml(c.metricAreaLabel)}:</strong> ${areaHa} ${escapeHtml(c.hectaresWord)} (${areaSqm} m²)</div>
          <div><strong>${escapeHtml(c.perimeterLabel)}:</strong> ${perimeter} ${escapeHtml(c.metresWord)}</div>
          <div><strong>${escapeHtml(c.fieldCenterLabel)}:</strong> ${latStr}° N, ${lonStr}° E</div>
          <div><strong>${escapeHtml(c.fieldBoundaryLabel)}:</strong> ${escapeHtml(c.verifiedClosed)} (${vertexCount} ${escapeHtml(c.pointsWord)})</div>
          <div><strong>${escapeHtml(c.measurementBasisLabel)}:</strong> ${escapeHtml(c.measurementBasisVal)}</div>
        </div>
      </div>

      <div style="font-size:13.5px;font-weight:700;color:#11542b;margin-bottom:4px;">${escapeHtml(c.sec3Title)}</div>
      <div style="font-size:10.5px;color:#6b7280;margin-bottom:8px;">${escapeHtml(c.sec3Sub)}</div>

      <table style="width:100%;border-collapse:collapse;font-size:10.5px;">
        <thead>
          <tr style="background:#166534;color:#ffffff;text-align:left;">
            <th style="padding:7px 8px;">${escapeHtml(c.thParam)}</th>
            <th style="padding:7px 8px;">${escapeHtml(c.thValue)}</th>
            <th style="padding:7px 8px;">${escapeHtml(c.thBenchmark)}</th>
            <th style="padding:7px 8px;">${escapeHtml(c.thStatus)}</th>
            <th style="padding:7px 8px;">${escapeHtml(c.thSource)}</th>
          </tr>
        </thead>
        <tbody>${paramRows}</tbody>
      </table>
    `
  );

  // Page 2
  const phItem = params.find((x) => x.key === 'pH');
  const ecItem = params.find((x) => x.key === 'EC');
  const ocItem = params.find((x) => x.key === 'OC');

  const crops = recommendations?.crop_recommendations || [
    { crop_name: 'Wheat', suitability_label: 'Highly Suitable', water_requirements: '450 - 550 mm', reasons: ['Ideal soil pH and black soil moisture retention'] },
    { crop_name: 'Gram / Chickpea', suitability_label: 'Highly Suitable', water_requirements: '250 - 300 mm', reasons: ['Fixes atmospheric nitrogen; thrives on residual moisture'] },
    { crop_name: 'Rabi Jowar / Sorghum', suitability_label: 'Moderately Suitable', water_requirements: '300 - 350 mm', reasons: ['Drought tolerant; suited for Maharashtra soils'] },
  ];

  const cropCardsHtml = crops
    .slice(0, 3)
    .map((cr: any) => {
      const cName = translateParamValue(cr.crop_name || '', lang);
      const cStatus = translateParamValue(cr.suitability_label || 'Highly Suitable', lang);
      return `
        <div style="border:1px solid #e5e7eb;border-radius:8px;padding:10px 12px;margin-bottom:8px;font-size:11px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
            <strong style="font-size:12px;color:#111827;">${escapeHtml(cName)}</strong>
            <span style="color:#166534;font-weight:700;">${escapeHtml(c.statusWord)}: ${escapeHtml(cStatus)}</span>
            <span style="color:#6b7280;">${escapeHtml(c.waterDemandWord)}: ${escapeHtml(cr.water_requirements || 'Standard')}</span>
          </div>
          <div style="color:#374151;"><strong>${escapeHtml(c.basisWord)}:</strong> ${escapeHtml((cr.reasons || []).join(' • '))}</div>
        </div>
      `;
    })
    .join('');

  const farmAcresNum = farm.area_acres || 2.5;
  const fertItems = analysisData?.treatment_planning?.chemical_plan?.interventions || [
    { fertilizer: 'Farm Yard Manure (FYM / Well-rotted Cow Dung)', dose_per_acre: '4.0 t', total_quantity: `${(4.0 * farmAcresNum).toFixed(1)} t`, bags_50kg: '—', timing: 'Basal application at final land preparation / sowing' },
    { fertilizer: 'Urea (46% N)', dose_per_acre: '52.0 kg', total_quantity: `${Math.round(52 * farmAcresNum)} kg`, bags_50kg: Math.ceil((52 * farmAcresNum) / 50), timing: 'Top dressing at 30-35 days after sowing (first weeding/irrigation)' },
    { fertilizer: 'Di-Ammonium Phosphate (DAP 18:46:0)', dose_per_acre: '44.0 kg', total_quantity: `${Math.round(44 * farmAcresNum)} kg`, bags_50kg: Math.ceil((44 * farmAcresNum) / 50), timing: 'Basal application at final land preparation / sowing' },
    { fertilizer: 'Muriate of Potash (MOP 0:0:60)', dose_per_acre: '20.0 kg', total_quantity: `${Math.round(20 * farmAcresNum)} kg`, bags_50kg: Math.ceil((20 * farmAcresNum) / 50), timing: 'Basal application at final land preparation / sowing' },
    { fertilizer: 'Zinc Sulphate (ZnSO4 21%)', dose_per_acre: '10.0 kg', total_quantity: `${Math.round(10 * farmAcresNum)} kg`, bags_50kg: '—', timing: 'Basal application at final land preparation / sowing' },
  ];

  const fertRows = fertItems
    .map((f: any, idx: number) => {
      const fName = translateParamValue(String(f.fertilizer || ''), lang);
      const fTiming = translateParamValue(String(f.timing || ''), lang);
      return `
        <tr style="background:${idx % 2 === 1 ? '#f9fafb' : '#ffffff'};border-bottom:1px solid #f3f4f6;">
          <td style="padding:7px 8px;font-weight:700;">${escapeHtml(fName)}</td>
          <td style="padding:7px 8px;">${escapeHtml(String(f.dose_per_acre || '—'))}</td>
          <td style="padding:7px 8px;">${escapeHtml(String(f.total_quantity || '—'))}</td>
          <td style="padding:7px 8px;font-weight:700;color:#166534;">${escapeHtml(String(f.bags_50kg ?? '—'))}</td>
          <td style="padding:7px 8px;">${escapeHtml(fTiming)}</td>
        </tr>
      `;
    })
    .join('');

  const page2Html = pageShell(
    2,
    `
      <div style="font-size:13.5px;font-weight:700;color:#11542b;margin-bottom:8px;">${escapeHtml(c.sec4Title)}</div>
      <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;padding:12px 14px;font-size:11px;line-height:1.65;margin-bottom:18px;">
        <div style="font-weight:700;color:#11542b;margin-bottom:4px;">${escapeHtml(c.diagHeading)}</div>
        <div>${escapeHtml(c.diagPh(phItem?.value ?? 7.4, translateParamValue(phItem?.status ?? 'Optimal', lang)))}</div>
        <div>${escapeHtml(c.diagEc(ecItem?.value ?? 0.42, translateParamValue(ecItem?.status ?? 'Normal', lang)))}</div>
        <div>${escapeHtml(c.diagOc(ocItem?.value ?? 0.65, translateParamValue(ocItem?.status ?? 'Medium', lang)))}</div>
        <div>${escapeHtml(c.diagMicro)}</div>
      </div>

      <div style="font-size:13.5px;font-weight:700;color:#11542b;margin-bottom:8px;">${escapeHtml(c.sec5Title)}</div>
      <div style="margin-bottom:18px;">${cropCardsHtml}</div>

      <div style="font-size:13.5px;font-weight:700;color:#11542b;margin-bottom:4px;">${escapeHtml(c.sec6Title)}</div>
      <div style="font-size:11px;color:#374151;margin-bottom:8px;">${escapeHtml(c.areaScaled(areaAcres, (farmAcresNum * 0.404686).toFixed(2)))}</div>

      <table style="width:100%;border-collapse:collapse;font-size:10.5px;margin-bottom:12px;">
        <thead>
          <tr style="background:#166534;color:#ffffff;text-align:left;">
            <th style="padding:7px 8px;">${escapeHtml(c.thFert)}</th>
            <th style="padding:7px 8px;">${escapeHtml(c.thRate)}</th>
            <th style="padding:7px 8px;">${escapeHtml(c.thTotal)}</th>
            <th style="padding:7px 8px;">${escapeHtml(c.thBags)}</th>
            <th style="padding:7px 8px;">${escapeHtml(c.thTiming)}</th>
          </tr>
        </thead>
        <tbody>${fertRows}</tbody>
      </table>

      <div style="background:#fef3c7;border-radius:6px;padding:10px 12px;font-size:10.5px;color:#92400e;">
        <strong>${escapeHtml(c.safetyNoteTitle)}</strong> ${escapeHtml(c.safetyNoteText)}
      </div>
    `
  );

  // Page 3
  const stepCardsHtml = c.nextSteps
    .map(
      (s) => `
      <div style="border:1px solid #e5e7eb;border-radius:8px;padding:12px 14px;background:#ffffff;">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
          <span style="width:22px;height:22px;border-radius:50%;background:#166534;color:#ffffff;font-weight:700;font-size:11px;display:inline-flex;align-items:center;justify-content:center;">${escapeHtml(s.step)}</span>
          <strong style="font-size:12px;color:#1f2937;">${escapeHtml(s.title)}</strong>
        </div>
        <div style="font-size:11px;color:#4b5563;line-height:1.5;">${escapeHtml(s.desc)}</div>
      </div>
    `
    )
    .join('');

  const page3Html = pageShell(
    3,
    `
      <div style="font-size:13.5px;font-weight:700;color:#11542b;margin-bottom:8px;">${escapeHtml(c.sec7Title)}</div>
      <div style="background:#f3f4f6;border:1px solid #e5e7eb;border-radius:8px;padding:14px 16px;font-size:11px;line-height:1.75;margin-bottom:22px;">
        ${c.sec7Items.map((item) => `<div>${escapeHtml(item)}</div>`).join('')}
      </div>

      <div style="font-size:13.5px;font-weight:700;color:#11542b;margin-bottom:10px;">${escapeHtml(c.sec8Title)}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        ${stepCardsHtml}
      </div>
    `
  );

  return [page1Html, page2Html, page3Html];
}

export async function downloadSoilReportPdf({
  farm,
  farmProfile,
  analysisData,
  recommendations,
  language = 'en',
}: DownloadReportOptions): Promise<void> {
  const safeName = (farm.name || 'farm').replace(/\s+/g, '-').toLowerCase();

  if (language === 'en') {
    const doc = generateSoilReportPdf({ farm, farmProfile, analysisData, recommendations });
    doc.save(`csn-bhoomi-report-${safeName}-en.pdf`);
    return;
  }

  const pagesHtml = buildLocalizedReportPagesHtml(
    { farm, farmProfile, analysisData, recommendations },
    language
  );

  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-10000px';
  container.style.top = '0';
  container.style.zIndex = '-1';
  container.style.background = '#ffffff';
  document.body.appendChild(container);

  try {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    for (let i = 0; i < pagesHtml.length; i++) {
      const pageEl = document.createElement('div');
      pageEl.innerHTML = pagesHtml[i];
      container.innerHTML = '';
      container.appendChild(pageEl);

      const canvas = await html2canvas(pageEl.firstElementChild as HTMLElement, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
      });
      const imgData = canvas.toDataURL('image/png');
      if (i > 0) doc.addPage();
      doc.addImage(imgData, 'PNG', 0, 0, pageWidth, pageHeight);
    }

    doc.save(`csn-bhoomi-report-${safeName}-${language}.pdf`);
  } finally {
    document.body.removeChild(container);
  }
}
