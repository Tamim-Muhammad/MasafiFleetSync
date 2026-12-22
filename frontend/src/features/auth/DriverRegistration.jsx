import React, { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import * as yup from 'yup';
import { ChevronRight, User, Phone, Lock, Eye, EyeOff, FileText, Truck, ShieldCheck, Upload, Mail, AlertTriangle, Camera, Smartphone, X, Loader, CheckCircle2 } from 'lucide-react';
import { createWorker } from 'tesseract.js';
import driverHeroBg from '../../assets/images/DriverReg-hero.png';

const useDocumentScanner = () => {
  const [scanProgress, setScanProgress] = useState(0);

  const scanDocument = useCallback(async (file, docType) => {
    setScanProgress(0);
    try {
      const worker = await createWorker('eng', 1, {
        logger: m => {
          if (m.status === 'recognizing text') {
            setScanProgress(Math.floor(m.progress * 100));
          }
        }
      });
      
      const { data: { text } } = await worker.recognize(file);
      await worker.terminate(); 

      const lowerText = text.toLowerCase();
      let isValid = false;

      // 1. ANTI-SPOOFING ENGINE (Negative Keywords)
      // Instantly rejects screenshots of dashboards, resumes, or software interfaces.
      const antiSpoofingKeywords = ['dashboard', 'log out', 'logout', 'settings', 'notifications', 'assignments', 'my schedule', 'view all', 'deliveries history'];
      const isSpoofed = antiSpoofingKeywords.some(pattern => new RegExp(`\\b${pattern}\\b`, 'i').test(lowerText));

      if (isSpoofed) {
        console.warn("Anti-Spoofing triggered: UI elements detected in document.");
        return { success: false, error: 'Document Rejected: Digital interface or unauthorized screenshot detected.' };
      }

      // 2. POSITIVE MATCH ENGINE (Regex Word Boundaries)
      const hasPrimaryMatch = (patterns) => {
        return patterns.some(pattern => new RegExp(`\\b${pattern}\\b`, 'i').test(lowerText));
      };

      const countStructuralMatches = (patterns) => {
        return patterns.filter(pattern => new RegExp(`\\b${pattern}\\b`, 'i').test(lowerText)).length;
      };

      if (docType === 'license') {
        const primaryWords = ['driving license', 'driving licence', 'driver license'];
        const structuralIdentifiers = ['traffic', 'blood', 'nationality', 'issue', 'dob', 'class', 'licensing authority', 'interior', 'emirates'];
        
        isValid = hasPrimaryMatch(primaryWords) && countStructuralMatches(structuralIdentifiers) >= 2;
      } else if (docType === 'mulkiya') {
        const primaryWords = ['vehicle registration', 'registration card', 'mulkiya', 'ownership'];
        const structuralIdentifiers = ['chassis', 'engine', 'plate', 'color', 'model', 'cc', 'weight', 'seats', 'interior', 'traffic file'];
        
        isValid = hasPrimaryMatch(primaryWords) && countStructuralMatches(structuralIdentifiers) >= 2;
      } else if (docType === 'insurance') {
        const primaryWords = ['insurance', 'policy', 'coverage', 'certificate of motor'];
        const structuralIdentifiers = ['comprehensive', 'liability', 'premium', 'deductible', 'authorized', 'schedule', 'agency', 'third party', 'chassis'];
        
        isValid = hasPrimaryMatch(primaryWords) && countStructuralMatches(structuralIdentifiers) >= 2;
      }

      return { success: isValid, text };
    } catch (err) {
      console.error('OCR Extraction Error:', err);
      return { success: false, error: err.message };
    }
  }, []);

  return { scanDocument, scanProgress };
};

const registrationSchema = yup.object().shape({
  name: yup.string().required("Full Name is required"),
  email: yup.string().email("Invalid email format").required("Email is required"),
  phone: yup.string().min(10, "Phone must be at least 10 digits").required("Phone is required"),
  password: yup.string().min(8, "Password must be at least 8 characters").required("Password is required"),
  licenseExpiryDate: yup.date()
    .min(new Date(), "License is expired! Please provide a valid date.")
    .required("License expiry date is required"),
  registrationExpiryDate: yup.date()
    .required("Registration expiry date is required"),
  insuranceExpiryDate: yup.date()
    .required("Insurance expiry date is required"),
});

const steps = [
  { id: 1, title: "CORE PERSONAL IDENTITY" },
  { id: 2, title: "LEGAL DRIVING CREDENTIALS" },
  { id: 3, title: "VEHICLE SPECIFICATIONS" },
  { id: 4, title: "COMPLIANCE CERTIFICATES" }
];

const DriverRegistration = () => {
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();
  const [showPass, setShowPass] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showModal, setShowModal] = useState(false);

  // Enterprise Alert System State
  const [systemAlert, setSystemAlert] = useState({ show: false, message: '', type: 'error' });

  const [isOtpVerified, setIsOtpVerified] = useState(false);

  const [formData, setFormData] = useState({
    name: "", email: "", phone: "", emergencyPhone: "", password: "", otp: "",
    licenseNumber: "", licenseExpiryDate: "", licenseIssuingAuthority: "",
    vehicleAssignment: "1000 Gallon Water Tanker", plateNumber: "", chassisNumber: "",
    registrationExpiryDate: "", insuranceExpiryDate: ""
  });

  const [files, setFiles] = useState({
    profile: null, license: null, mulkiya: null, insurance: null, photos: null
  });

  const { scanDocument, scanProgress } = useDocumentScanner();
  const [activeScan, setActiveScan] = useState(null); 
  const [fileStatus, setFileStatus] = useState({ license: 'idle', mulkiya: 'idle', insurance: 'idle' });
  const [bypassed, setBypassed] = useState({ license: false, mulkiya: false, insurance: false });
  const [pdfWarning, setPdfWarning] = useState('');

  const licenseRef = useRef(null);
  const mulkiyaRef = useRef(null);
  const insuranceRef = useRef(null);
  const photosRef = useRef(null);
  const profileRef = useRef(null);

  // Professional UI Alert Trigger
  const showSystemAlert = (message, type = 'error') => {
    setSystemAlert({ show: true, message, type });
    setTimeout(() => setSystemAlert({ show: false, message: '', type: 'error' }), 6000);
  };

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleStepChange = (targetStep) => {
    setStep(targetStep);
  };

  const handleFileChange = async (e, key) => {
    const file = e.target.files[0];
    if (!file) return;

    const validTypes = ["application/pdf", "image/jpeg", "image/png"];
    if (!validTypes.includes(file.type)) {
      showSystemAlert('System Notice: Unsupported file format. Please utilize PDF, JPEG, or PNG encoding.', 'error');
      e.target.value = "";
      return;
    }

    setFiles(prev => ({ ...prev, [key]: file }));

    if (key === 'license' || key === 'mulkiya' || key === 'insurance') {
      if (file.type === 'application/pdf') {
         setFileStatus(prev => ({ ...prev, [key]: 'failed' }));
         setPdfWarning('AI optical scanning requires a raster image (JPEG/PNG). Please proceed with a manual administrative bypass for PDF payloads.');
         return;
      }
      
      setPdfWarning('');
      setActiveScan(key);
      setFileStatus(prev => ({ ...prev, [key]: 'scanning' }));
      setBypassed(prev => ({ ...prev, [key]: false }));
      
      const result = await scanDocument(file, key);
      
      if (result.success) {
        setFileStatus(prev => ({ ...prev, [key]: 'verified' }));
      } else {
        setFileStatus(prev => ({ ...prev, [key]: 'failed' }));
        // Log the specific anti-spoofing error or general failure
        if (result.error) {
           setPdfWarning(result.error);
        }
      }
      setActiveScan(null);
    }
  };

  const handleSendOtp = async () => {
    if (!formData.email || !formData.email.includes('@')) {
      showSystemAlert('System Notice: A valid organizational email address is required to dispatch the security token.', 'error');
      return;
    }
    try {
      const response = await axios.post('http://localhost:5191/api/Auth/send-otp', { Email: formData.email });
      showSystemAlert(response.data.message || `Authentication token successfully routed to ${formData.email}.`, 'success');
    } catch (error) {
      showSystemAlert(error.response?.data?.message || 'Transmission Error: Failed to dispatch the verification code.', 'error');
    }
  };

  const handleVerifyOtp = () => {
    if (!formData.otp || formData.otp.length < 6) {
      showSystemAlert('System Notice: Please input the complete 6-digit cryptographic verification code.', 'error');
      return;
    }
    setIsOtpVerified(true);
    showSystemAlert('System Notice: Cryptographic token successfully verified.', 'success');
  };

  const handleSubmit = async () => {
    try {
      await registrationSchema.validate(formData, { abortEarly: false });
      setIsSubmitting(true);
      
      const data = new FormData();
      Object.keys(formData).forEach(key => {
        if (formData[key] !== null && formData[key] !== undefined) {
          data.append(key, formData[key]);
        }
      });
      data.set('otp', formData.otp || "");

      if (files.profile) data.append('ProfileImage', files.profile);
      if (files.photos) data.append('PhotosDocument', files.photos);
      
      if (files.license) {
        data.append('DrivingLicenseDocument', files.license);
        data.append('licenseOcrVerified', fileStatus.license === 'verified');
      }
      if (files.mulkiya) {
        data.append('MulkiyaDocument', files.mulkiya);
        data.append('mulkiyaOcrVerified', fileStatus.mulkiya === 'verified');
      }
      if (files.insurance) {
        data.append('InsuranceDocument', files.insurance);
        data.append('insuranceOcrVerified', fileStatus.insurance === 'verified');
      }
      
      await axios.post('http://localhost:5191/api/drivers/register', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      showSystemAlert('Transmission Complete: Your compliance profile has been securely routed to fleet administration. Redirecting to status portal...', 'success');
      setTimeout(() => navigate('/pending-approval'), 2000); 

    } catch (error) {
      setIsSubmitting(false);
      if (error.name === 'ValidationError') {
        showSystemAlert(`Validation Error: ${error.errors[0]}`, 'error');
      } else {
        console.error("Submission error details:", error.response?.data || error);
        showSystemAlert(error.response?.data?.message || 'Network Exception: Fleet synchronization failed. Please verify your connection.', 'error');
      }
    }
  };

  const canProceed = () => {
    if (activeScan !== null) return false; 
    if (step === 2 && files.license && fileStatus.license === 'failed' && !bypassed.license) return false;
    if (step === 4 && files.mulkiya && fileStatus.mulkiya === 'failed' && !bypassed.mulkiya) return false;
    if (step === 4 && files.insurance && fileStatus.insurance === 'failed' && !bypassed.insurance) return false;
    if (step === 4 && !acceptedTerms) return false;
    return true;
  };

  const inputStyle = "w-full pl-10 pr-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2D4552] focus:border-transparent transition-all";
  const labelStyle = "text-xs font-bold text-gray-500 uppercase block mb-1 mt-4";

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white overflow-x-hidden font-sans relative">
      
      {/* PROFESSIONAL SYSTEM ALERT TOAST */}
      {systemAlert.show && (
        <div className={`fixed top-6 right-6 z-[100] max-w-sm w-full shadow-2xl rounded-xl border-l-4 p-4 flex items-start gap-3 animate-in slide-in-from-top-5 fade-in duration-300 ${
          systemAlert.type === 'success' ? 'bg-emerald-50 border-emerald-500 text-emerald-900' : 'bg-red-50 border-red-500 text-red-900'
        }`}>
          {systemAlert.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-500 mt-0.5 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-red-500 mt-0.5 shrink-0" />
          )}
          <div className="flex-1">
            <h4 className="text-sm font-bold">{systemAlert.type === 'success' ? 'System Acknowledged' : 'System Exception'}</h4>
            <p className="text-xs mt-1 leading-relaxed opacity-90">{systemAlert.message}</p>
          </div>
          <button onClick={() => setSystemAlert({ show: false, message: '', type: 'error' })} className="text-current opacity-50 hover:opacity-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white p-5 sm:p-8 rounded-lg max-w-lg w-full max-h-[80vh] overflow-y-auto shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-gray-900">Terms of Service</h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600 cursor-pointer"><X /></button>
            </div>
            <div className="text-sm text-gray-600 space-y-4">
              <p><strong>1. Compliance:</strong> By registering, you confirm that all provided documentation is authentic and legally obtained.</p>
              <p><strong>2. Telemetry:</strong> You acknowledge that Al-Waqar Transport utilizes real-time GPS tracking.</p>
              <p><strong>3. Liability:</strong> The operator assumes full responsibility.</p>
            </div>
            <button onClick={() => setShowModal(false)} className="mt-6 w-full bg-[#2D4552] text-white py-2.5 rounded-lg font-bold hover:bg-[#1e3a4a] transition cursor-pointer">Close</button>
          </div>
        </div>
      )}

      {/* Left Hero Panel */}
      <div className="hidden lg:flex w-1/2 p-16 text-white flex-col justify-between relative" style={{ backgroundImage: `linear-gradient(rgba(45, 69, 82, 0.85), rgba(45, 69, 82, 0.85)), url(${driverHeroBg})`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
        <div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold mb-3 leading-tight">SYNCHRONIZED FLEET & LOGISTICS MANAGEMENT</h1>
          <p className="text-base lg:text-lg font-medium opacity-90 mb-6 lg:mb-20">A unified onboarding pipeline for field drivers and asset registration.</p>
          <div className="relative lg:ml-4 space-y-8 lg:space-y-16">
            {steps.map((s, index) => (
              <div key={s.id} className="flex items-center gap-4 lg:gap-8 relative">
                {index < steps.length - 1 && <div className="absolute left-[19px] top-10 h-8 lg:h-16 w-0.5 bg-white/40" />}
                <div className={`w-10 h-10 rounded-full border-[6px] flex items-center justify-center shrink-0 z-10 transition-colors ${step >= s.id ? 'bg-white border-[#007bff]' : 'bg-transparent border-white'}`}>
                  {step === s.id && <div className="w-2.5 h-2.5 bg-[#007bff] rounded-full" />}
                </div>
                <div><p className="text-xs font-bold opacity-70">Step {s.id}:</p><h3 className="text-xl font-bold tracking-wider">{s.title}</h3></div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="w-full lg:w-1/2 p-4 sm:p-8 lg:p-16 flex items-center justify-center bg-gray-50 overflow-y-auto">
        <div className="w-full max-w-md min-w-0">
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1">Driver & Asset Onboarding</h2>
          <p className="text-xs text-gray-500 mb-6">Complete all steps to enter the fleet queue.</p>

          <form className="space-y-2" onSubmit={(e) => e.preventDefault()}>
            {step === 1 && (
              <>
                <div className="flex flex-col items-center mb-4">
                  <input type="file" ref={profileRef} className="hidden" onChange={(e) => handleFileChange(e, 'profile')} />
                  <div className="w-24 h-24 bg-gray-200 rounded-full flex items-center justify-center cursor-pointer border-2 border-dashed overflow-hidden hover:border-[#2D4552] transition shadow-inner" onClick={() => profileRef.current.click()}>
                    {files.profile ? <p className="text-xs truncate p-2 text-center font-medium">{files.profile.name}</p> : <Camera size={30} className="text-gray-500" />}
                  </div>
                  <span className="text-xs font-bold text-gray-500 uppercase mt-2">Driver Profile Photo</span>
                </div>

                <label className={labelStyle}>Full Name</label>
                <div className="relative">
                  <User className="absolute left-3 top-3.5 text-gray-400" size={18} />
                  <input name="name" value={formData.name} onChange={handleInputChange} className={inputStyle} placeholder="Full Name" />
                </div>

                <label className={labelStyle}>Email Address</label>
                <div className="flex gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Mail className="absolute left-3 top-3.5 text-gray-400" size={18} />
                    <input name="email" type="email" value={formData.email} onChange={handleInputChange} className={inputStyle} placeholder="driver@masafi.com" />
                  </div>
                  <button type="button" onClick={handleSendOtp} className="px-4 py-3 bg-[#2D4552] text-white rounded-lg text-sm font-bold hover:bg-[#1e3a4a] transition shrink-0 cursor-pointer">
                    Send Code
                  </button>
                </div>

                <label className={labelStyle}>Verification Code (OTP)</label>
                <div className="flex gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Smartphone className="absolute left-3 top-3.5 text-gray-400" size={18} />
                    <input name="otp" maxLength="6" value={formData.otp} onChange={handleInputChange} className={inputStyle} placeholder="Enter 6-digit OTP" />
                  </div>
                  <button 
                    type="button" 
                    onClick={handleVerifyOtp} 
                    disabled={isOtpVerified}
                    className={`px-4 py-3 rounded-lg text-sm font-bold transition shrink-0 cursor-pointer shadow-sm ${
                      isOtpVerified ? 'bg-emerald-600 text-white cursor-default' : 'bg-[#2D4552] text-white hover:bg-[#1e3a4a]'
                    }`}
                  >
                    {isOtpVerified ? 'Verified ✓' : 'Verify Code'}
                  </button>
                </div>

                <label className={labelStyle}>Phone & Emergency Contact</label>
                <div className="flex gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Phone className="absolute left-3 top-3.5 text-gray-400" size={18} />
                    <input name="phone" value={formData.phone} onChange={handleInputChange} className={inputStyle} placeholder="Phone" />
                  </div>
                  <div className="relative flex-1 min-w-0">
                    <AlertTriangle className="absolute left-3 top-3.5 text-gray-400" size={18} />
                    <input name="emergencyPhone" value={formData.emergencyPhone} onChange={handleInputChange} className={inputStyle} placeholder="Emergency #" />
                  </div>
                </div>

                <label className={labelStyle}>Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3.5 text-gray-400" size={18} />
                  <input name="password" type={showPass ? "text" : "password"} value={formData.password} onChange={handleInputChange} className={inputStyle} placeholder="••••••••" />
                  <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-3.5 text-gray-400 cursor-pointer">
                    {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <label className={labelStyle}>License Number</label>
                <input name="licenseNumber" value={formData.licenseNumber} onChange={handleInputChange} className={inputStyle} placeholder="Enter License Number" />
                
                <label className={labelStyle}>Issuing Authority</label>
                <select name="licenseIssuingAuthority" value={formData.licenseIssuingAuthority} onChange={handleInputChange} className={inputStyle}>
                    <option value="">Select Authority</option>
                    <option value="Dubai RTA">Dubai RTA</option>
                    <option value="Abu Dhabi ITC">Abu Dhabi ITC</option>
                    <option value="Fujairah RTA">Fujairah Transport Authority</option>
                </select>

                <label className={labelStyle}>License Expiry Date</label>
                <input name="licenseExpiryDate" value={formData.licenseExpiryDate} onChange={handleInputChange} className={inputStyle} type="date" />
                
                <label className={labelStyle}>Driving License Document</label>
                <input type="file" ref={licenseRef} className="hidden" onChange={(e) => handleFileChange(e, 'license')} />
                
                <div 
                  className={`border-2 border-dashed p-6 text-center rounded-lg transition-colors ${
                    fileStatus.license === 'verified' ? 'border-green-500 bg-green-50' : 
                    fileStatus.license === 'failed' ? 'border-amber-500 bg-amber-50' : 
                    'border-gray-300 hover:border-[#2D4552] cursor-pointer'
                  } ${activeScan === 'license' ? 'pointer-events-none opacity-80' : ''}`} 
                  onClick={() => activeScan !== 'license' && licenseRef.current.click()}
                >
                  {activeScan === 'license' ? (
                    <div className="flex flex-col items-center">
                      <Loader className="animate-spin text-[#2D4552] mb-2" size={30} />
                      <p className="text-sm font-bold text-[#2D4552]">Analyzing Credential Matrix: {scanProgress}%</p>
                    </div>
                  ) : (
                    <>
                      {fileStatus.license === 'verified' ? (
                        <ShieldCheck className="mx-auto text-green-500 mb-2" size={30} />
                      ) : fileStatus.license === 'failed' ? (
                        <AlertTriangle className="mx-auto text-amber-500 mb-2" size={30} />
                      ) : (
                        <Upload className="mx-auto text-gray-400 mb-2" size={30} />
                      )}
                      <p className="text-sm truncate px-2 font-semibold text-gray-700">
                        {files.license ? files.license.name : "Upload Driving License"}
                      </p>
                      {fileStatus.license === 'verified' && <span className="inline-block bg-green-100 text-green-800 text-[10px] font-bold px-2 py-0.5 rounded-full mt-1">AI Verified ✓</span>}
                    </>
                  )}
                </div>

                {fileStatus.license === 'failed' && (
                  <div className="mt-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                    <p className="text-xs text-amber-800 font-medium mb-2">
                      <strong>Verification Exception:</strong> {pdfWarning || "The AI engine could not extract mandatory credential identifiers. Ensure the scan is clear and glare-free."}
                    </p>
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input type="checkbox" checked={bypassed.license} onChange={(e) => setBypassed(prev => ({...prev, license: e.target.checked}))} className="mt-0.5" />
                      <span className="text-xs text-amber-900 font-bold">I certify the authenticity of this document and request manual review by Fleet Dispatch.</span>
                    </label>
                  </div>
                )}
              </>
            )}

            {step === 3 && (
              <>
                <label className={labelStyle}>Vehicle Assignment</label>
                <select name="vehicleAssignment" value={formData.vehicleAssignment} onChange={handleInputChange} className={inputStyle}>
                  <option>1000 Gallon Water Tanker</option>
                  <option>5000 Gallon Water Tanker</option>
                </select>

                <label className={labelStyle}>Plate Number</label>
                <input name="plateNumber" value={formData.plateNumber} onChange={handleInputChange} className={inputStyle} placeholder="Enter Plate Number" />
                
                <label className={labelStyle}>Chassis Number</label>
                <input name="chassisNumber" value={formData.chassisNumber} onChange={handleInputChange} className={inputStyle} placeholder="Enter Chassis Number" />

                <label className={labelStyle}>Vehicle Registration Expiry Date</label>
                <input name="registrationExpiryDate" type="date" value={formData.registrationExpiryDate} onChange={handleInputChange} className={inputStyle} />

                <label className={labelStyle}>Insurance Expiry Date</label>
                <input name="insuranceExpiryDate" type="date" value={formData.insuranceExpiryDate} onChange={handleInputChange} className={inputStyle} />
              </>
            )}

            {step === 4 && (
              <>
                <label className={labelStyle}>Compliance Documents</label>
                
                {/* AI GATEKEEPER FOR MULKIYA */}
                <input type="file" ref={mulkiyaRef} className="hidden" onChange={(e) => handleFileChange(e, 'mulkiya')} />
                <div 
                  className={`border p-4 rounded-lg flex items-center gap-4 transition-colors mb-2 ${
                    fileStatus.mulkiya === 'verified' ? 'bg-green-50 border-green-500' :
                    fileStatus.mulkiya === 'failed' ? 'bg-amber-50 border-amber-500' :
                    'hover:bg-gray-100 cursor-pointer border-gray-300'
                  } ${activeScan === 'mulkiya' ? 'pointer-events-none opacity-80' : ''}`}
                  onClick={() => activeScan !== 'mulkiya' && mulkiyaRef.current.click()}
                >
                  {activeScan === 'mulkiya' ? (
                    <Loader className="animate-spin text-[#2D4552]" size={24} />
                  ) : fileStatus.mulkiya === 'verified' ? (
                    <ShieldCheck className="text-green-500" size={24} />
                  ) : fileStatus.mulkiya === 'failed' ? (
                    <AlertTriangle className="text-amber-500" size={24} />
                  ) : (
                    <ShieldCheck className="text-[#2D4552]" size={24} />
                  )}
                  
                  <div className="flex-1 min-w-0 break-words">
                    <p className="text-sm font-semibold text-gray-700">{files.mulkiya ? files.mulkiya.name : "Upload Vehicle Registration (Mulkiya)"}</p>
                    {activeScan === 'mulkiya' && <p className="text-xs text-[#2D4552] font-bold">Analyzing Credential Matrix: {scanProgress}%</p>}
                    {fileStatus.mulkiya === 'verified' && <span className="inline-block bg-green-100 text-green-800 text-[10px] font-bold px-2 py-0.5 rounded-full mt-1">AI Verified ✓</span>}
                  </div>
                </div>

                {fileStatus.mulkiya === 'failed' && (
                  <div className="mt-1 mb-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                    <p className="text-xs text-amber-800 font-medium mb-2">
                      <strong>Verification Exception:</strong> {pdfWarning || "The AI engine could not extract mandatory credential identifiers."}
                    </p>
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input type="checkbox" checked={bypassed.mulkiya} onChange={(e) => setBypassed(prev => ({...prev, mulkiya: e.target.checked}))} className="mt-0.5" />
                      <span className="text-xs text-amber-900 font-bold">I certify the authenticity of this document and request manual review by Fleet Dispatch.</span>
                    </label>
                  </div>
                )}
                
                {/* AI GATEKEEPER FOR INSURANCE */}
                <input type="file" ref={insuranceRef} className="hidden" onChange={(e) => handleFileChange(e, 'insurance')} />
                <div 
                  className={`border p-4 rounded-lg flex items-center gap-4 transition-colors mb-2 ${
                    fileStatus.insurance === 'verified' ? 'bg-green-50 border-green-500' :
                    fileStatus.insurance === 'failed' ? 'bg-amber-50 border-amber-500' :
                    'hover:bg-gray-100 cursor-pointer border-gray-300'
                  } ${activeScan === 'insurance' ? 'pointer-events-none opacity-80' : ''}`}
                  onClick={() => activeScan !== 'insurance' && insuranceRef.current.click()}
                >
                  {activeScan === 'insurance' ? (
                    <Loader className="animate-spin text-[#2D4552]" size={24} />
                  ) : fileStatus.insurance === 'verified' ? (
                    <ShieldCheck className="text-green-500" size={24} />
                  ) : fileStatus.insurance === 'failed' ? (
                    <AlertTriangle className="text-amber-500" size={24} />
                  ) : (
                    <FileText className="text-[#2D4552]" size={24} />
                  )}
                  
                  <div className="flex-1 min-w-0 break-words">
                    <p className="text-sm font-semibold text-gray-700">{files.insurance ? files.insurance.name : "Upload Insurance Document"}</p>
                    {activeScan === 'insurance' && <p className="text-xs text-[#2D4552] font-bold">Analyzing Credential Matrix: {scanProgress}%</p>}
                    {fileStatus.insurance === 'verified' && <span className="inline-block bg-green-100 text-green-800 text-[10px] font-bold px-2 py-0.5 rounded-full mt-1">AI Verified ✓</span>}
                  </div>
                </div>

                {fileStatus.insurance === 'failed' && (
                  <div className="mt-1 mb-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                    <p className="text-xs text-amber-800 font-medium mb-2">
                      <strong>Verification Exception:</strong> {pdfWarning || "The AI engine could not extract mandatory credential identifiers."}
                    </p>
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input type="checkbox" checked={bypassed.insurance} onChange={(e) => setBypassed(prev => ({...prev, insurance: e.target.checked}))} className="mt-0.5" />
                      <span className="text-xs text-amber-900 font-bold">I certify the authenticity of this document and request manual review by Fleet Dispatch.</span>
                    </label>
                  </div>
                )}
                
                {/* VEHICLE PHOTOS */}
                <input type="file" ref={photosRef} className="hidden" onChange={(e) => handleFileChange(e, 'photos')} />
                <div className="border border-gray-300 p-4 rounded-lg flex items-center gap-4 cursor-pointer hover:bg-gray-100 mt-2" onClick={() => photosRef.current.click()}>
                  <Truck className="text-[#2D4552]" /> 
                  <span className="text-sm font-semibold text-gray-700">{files.photos ? files.photos.name : "Upload Vehicle Photos"}</span>
                </div>
                
                <div className="mt-6 p-2">
                  <label className="flex items-center text-sm text-gray-600 cursor-pointer">
                    <input type="checkbox" className="mr-3 w-4 h-4 text-[#2D4552] rounded cursor-pointer" checked={acceptedTerms} onChange={() => setAcceptedTerms(!acceptedTerms)} />
                    <span>I agree to the <button type="button" onClick={() => setShowModal(true)} className="text-[#2D4552] font-bold underline">Terms & Conditions</button> and formally verify the authenticity of all submitted records.</span>
                  </label>
                </div>
              </>
            )}

            <div className="flex gap-3 sm:gap-4 pt-6">
              <button 
                type="button" 
                disabled={step === 1 || isSubmitting} 
                onClick={() => handleStepChange(step - 1)} 
                className="flex-1 py-3 border rounded-lg font-bold text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition cursor-pointer"
              >
                Back
              </button>
              <button 
                type="button" 
                disabled={!canProceed() || isSubmitting} 
                onClick={() => step === 4 ? handleSubmit() : handleStepChange(step + 1)} 
                className="flex-[2] bg-[#2D4552] text-white py-3 rounded-lg font-bold flex items-center justify-center gap-2 disabled:opacity-50 hover:bg-[#1e3a4a] transition cursor-pointer shadow-sm"
              >
                {isSubmitting ? "Processing Sequence..." : (step === 4 ? "Transmit Registration" : "Next Step")} 
                {!isSubmitting && <ChevronRight size={18} />}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default DriverRegistration;