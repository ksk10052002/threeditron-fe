"use client";
import React, { useState, useEffect } from "react";
import DropdownInput from "../components/DropdownInput";
import CustomInput from "../components/CustomInput";
import ColorSelector from "./ColorSelector";
import STLViewer from "../components/STLViewer";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import { stlDetailsStore } from "@/store/userDetails";
import { routerGuard } from "@/store/pageAllowStore";
// import Hero from "../components/hero";

const Stl = () => {
  const router = useRouter();
  const [manualWeight, setManualWeight] = useState<number | string | null>(null);
  const [material, setMaterial] = useState<string | number>("");
  const [infill, setInfill] = useState<string | number>("");
  const [shipping, setShipping] = useState<string | number>("");
  const [quantity, setQuantity] = useState<number | string>(1);
  const [color, setColor] = useState<string | number>("");
  const [stlFile, setStlFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [fileUrl, setFileUrl] = useState("");
  const [volume, setVolume] = useState<number | null>(null);
  const [dimensions, setDimensions] = useState({
    x: 0,
    y: 0,
    z: 0,
  });
  const [dragActive, setDragActive] = useState(false);

  // Store states
  const setStoreWeight = stlDetailsStore((s) => s.setWeight);
  const setStoreMaterial = stlDetailsStore((s) => s.setMaterial);
  const setStoreInfill = stlDetailsStore((s) => s.setInfill);
  const setStoreShipping = stlDetailsStore((s) => s.setShipping);
  const setStoreQuantity = stlDetailsStore((s) => s.setQuantity);
  const setStoreColor = stlDetailsStore((s) => s.setColor);
  const setStoreStlFile = stlDetailsStore((s) => s.setStlFile);
  const setEstimatedPrice = stlDetailsStore((state) => state.setEstimatedPrice);
  const densities: Record<number, number> = { 1: 1.24, 2: 1.04, 3: 1.21, 4: 1.27 };
  const weight = manualWeight ?? (volume === null ? "" : Number((volume / 1000 * (densities[Number(material)] ?? 1.24)).toFixed(2)));
  const printTime = volume === null ? null : Number((volume / 5000).toFixed(2));
  const buildError = dimensions.x > 220 || dimensions.y > 220 || dimensions.z > 250;
  useEffect(() => () => { if (fileUrl) URL.revokeObjectURL(fileUrl); }, [fileUrl]);

  const enableAccessUserDetails = routerGuard((s) => s.enableAccessUserDetails);
  const disableAccessUserDetails = routerGuard(
    (s) => s.disableAccessUserDetails,
  );

  <p className="text-white">{fileUrl}</p>;

  const handleQuantityBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    const value = event.target.value;
    if (value === "") {
      setQuantity(1);
      return;
    }
    if (!Number.isInteger(Number(value))) return;
  };
  const handleQuantityChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    if (value === "") {
      setQuantity("");
      return;
    }
    if (!Number.isInteger(Number(value))) return;
    if (Number.parseInt(value, 10) < 1) {
      setQuantity(1);
      return;
    }
    setQuantity(Number.parseInt(value, 10));
  };

  const handleWeightChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    if (value === "") {
      setManualWeight("");
      return;
    }
    setManualWeight(Number(value));
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!/\.stl$/i.test(file.name) || file.size < 20 || file.size > 5 * 1024 * 1024) {
      toast.error("Choose an STL file up to 5 MB.");
      return;
    }
    const url = URL.createObjectURL(file);

    setStlFile(file);
    setFileUrl(url);
    setVolume(null);
    setDimensions({ x: 0, y: 0, z: 0 });
    setUploading(true);
    setUploadProgress(10);
    setUploading(false);
    setUploadSuccess(true);

    event.target.value = "";

    // reset pricing calculator
    setMaterial("");
    setInfill("");
    setShipping(1);
    setQuantity(1);
    setManualWeight(null);
    setEstimatedPrice(0);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = () => {
    setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);

    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    if (!/\.stl$/i.test(file.name) || file.size < 20 || file.size > 5 * 1024 * 1024) {
      toast.error("Choose an STL file up to 5 MB.");
      return;
    }

    setManualWeight(null);
    const url = URL.createObjectURL(file);

    setStlFile(file);
    setFileUrl(url);

    setVolume(null);
    setDimensions({ x: 0, y: 0, z: 0 });

    setUploading(true);
    setUploadProgress(10);
    setUploading(false);
    setUploadSuccess(true);
    // clear drag memory
    e.dataTransfer.clearData();
  };

  const handleProceed = (e: React.MouseEvent) => {
    e.preventDefault();
    if (buildError || volume === null || !stlFile) {
      toast.error("Choose a printable STL model before continuing.");
      return;
    }
    if (material === "" || infill === "" || shipping === "" || color === "") {
      if (material === "") {
        toast.error("Please select a material");
      } else if (infill === "") {
        toast.error("Please select an infill");
      } else if (shipping === "") {
        toast.error("Please select a shipping option");
      } else if (color === "") {
        toast.error("Please select a color");
      }
      // Remove access when requirements didnt met
      disableAccessUserDetails();
    } else {
      setStoreWeight(weight);
      setEstimatedPrice(estimatedPrice);
      setStoreMaterial(material);
      setStoreInfill(infill);
      setStoreShipping(shipping);
      setStoreQuantity(quantity);
      setStoreColor(color);
      setStoreStlFile(stlFile);
      // Give acces when requirements met
      enableAccessUserDetails();
      toast.success("yay ! lets procced.");
      router.push("/CustomerDetails");
    }
  };
  const calculatePrice = () => {
    if (!weight || !material) return { materialCost: 0, infillCost: 0, deliveryCost: 0, estimatedPrice: 0 };

    let materialRate = 0;

    if (material === 1) materialRate = 10;
    if (material === 2) materialRate = 15;
    if (material === 3) materialRate = 25;
    if (material === 4) materialRate = 40;

    const baseMaterialCost = Number(weight) * materialRate;

    const infillMultiplier: Record<number, number> = {
      1: 0,
      2: 0.1,
      3: 0.3,
      4: 0.4,
      5: 0.5,
      6: 0.6,
      7: 0.7,
      8: 0.8,
      9: 0.9,
      10: 1,
    };

    const infillAdjustment =
      baseMaterialCost * (infillMultiplier[infill as number] || 0);

    const shippingMultiplier: Record<number, number> = {
      1: 0,
      2: 0.5,
      3: 1,
    };

    const subtotal =
      (baseMaterialCost + infillAdjustment) * Number(quantity || 1);

    const shippingValue =
      subtotal * (shippingMultiplier[shipping as number] || 0);

    const total = subtotal + shippingValue;

    return { materialCost: Math.ceil(baseMaterialCost), infillCost: Math.ceil(infillAdjustment),
      deliveryCost: Math.ceil(shippingValue), estimatedPrice: Math.ceil(total) };
  };
  const { materialCost, infillCost, deliveryCost, estimatedPrice } = calculatePrice();

  return (
    // <>
    /* <Hero /> */

    <div className="min-h-screen bg-gradient-to-br from-gray via-[#0f0f0f] to-[#eba613] text-white px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-20">
      <h2 className="text-2xl sm:text-3xl text-center mb-8">Preview Your STL and Request an Estimate</h2>
      <div className="max-w-5xl mx-auto flex flex-col lg:flex-row justify-center items-start gap-8 lg:gap-10">
        <div className="w-full max-w-[420px] mx-auto text-center">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`border border-yellow-500 rounded-xl aspect-square w-full relative overflow-hidden flex flex-col gap-2 px-4 items-center justify-center shadow-[0_0_30px_rgba(255,204,0,0.15)] transition-all duration-200
          ${dragActive ? "bg-yellow-500/20 scale-105" : "bg-[#0b0b0b]"}`}
          >
            {fileUrl ? (
              <div className="absolute inset-0">
                <STLViewer
                  key={fileUrl}
                  fileUrl={fileUrl}
                  color={color}
                  onVolume={setVolume}
                  onDimensions={setDimensions}
                />
              </div>
            ) : (
              <>
                <p className="text-yellow-400 text-lg font-bold">
                  Drag & Drop your STL file here
                </p>

                <p className="text-gray-400 text-sm">or click to browse</p>

                <input
                  type="file"
                  accept=".stl"
                  onChange={handleFileUpload}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
              </>
            )}
            {uploading && (
              <div className="mt-5 w-full">
                <div className="w-full bg-gray-700 rounded-full h-4">
                  <div
                    className="bg-yellow-400 h-4 rounded-full transition-all duration-300"
                    style={{
                      width: `${uploadProgress}%`,
                    }}
                  />
                </div>

                <p className="text-center mt-2">
                  Uploading STL...
                  {uploadProgress}%
                </p>
              </div>
            )}
          </div>

          {fileUrl && (
            <div className="mt-4 flex justify-center w-full">
              <label className="bg-linear-to-r from-yellow-500 to-amber-500 hover:from-amber-500 hover:to-yellow-500 text-black px-4 py-2 rounded-lg font-bold cursor-pointer">
                Upload New STL
                <input
                  type="file"
                  accept=".stl"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {fileUrl && (
            <div>
              <div className="mt-4 w-full border border-yellow-500 rounded-xl bg-gradient-to-b from-[#111] to-[#050505] p-3 sm:p-4">
                <h3 className="text-yellow-400 font-bold text-center mb-4">
                  Model Information
                </h3>
                <div className="grid grid-cols-3 text-center text-xs sm:text-sm border border-yellow-500 rounded-lg overflow-hidden">
                  {/* Header */}
                  <div className="bg-yellow-500 text-black font-bold py-2">
                    Volume
                  </div>
                  <div className="bg-yellow-500 text-black font-bold py-2">
                    Dimensions
                  </div>
                  <div className="bg-yellow-500 text-black font-bold py-2">
                    Print Time
                  </div>

                  {/* Values */}
                  <div className="py-3 border-t border-yellow-500">
                    {volume ? (volume / 1000).toFixed(2) + " cm³" : "-"}
                  </div>

                  <div className="py-3 border-t border-yellow-500">
                    {dimensions
                      ? `${dimensions.x.toFixed(1)} × ${dimensions.y.toFixed(1)} × ${dimensions.z.toFixed(1)} mm`
                      : "-"}
                  </div>

                  <div className="py-3 border-t border-yellow-500">
                    {printTime ? `${printTime} hrs` : "-"}
                  </div>
                </div>
              </div>
              <br />
              <p className="text-white">
                Uploading: {uploading ? "YES" : "NO"} | Success:{" "}
                {uploadSuccess ? "YES" : "NO"} | Progress: {uploadProgress}
              </p>
              {
                <button
                  disabled={uploading || !uploadSuccess}
                  className={`mt-8 rounded-xl py-3 px-6 sm:px-10 text-base sm:text-xl font-bold
                    ${
                      uploading || !uploadSuccess
                        ? "bg-gray-600 cursor-not-allowed"
                        : "bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-amber-500 hover:to-yellow-500 text-black"
                    }`}
                  onClick={handleProceed}
                >
                  {uploading
                    ? "Uploading..."
                    : uploadSuccess
                      ? "PROCEED!"
                      : "Waiting for Upload"}
                </button>
              }
            </div>
          )}

          {buildError && (
            <div className="mt-3 w-full bg-red-500 text-white text-sm font-bold text-center py-2 px-3 rounded-lg">
              ⚠ Model exceeds printer build volume (220 × 220 × 250 mm)
            </div>
          )}
        </div>

        <div className="border border-yellow-500 rounded-xl p-4 sm:p-6 w-full max-w-[420px] mx-auto bg-gradient-to-b from-[#111] to-[#050505] shadow-lg flex flex-col items-center justify-center">
          <h3 className="text-xl font-bold text-center mb-4 flex flex-col gap-4">
            Pricing Calculator
          </h3>

          <CustomInput
            className="mb-4"
            label="Weight Auto_Detect"
            value={weight}
            readOnly
            onChange={handleWeightChange}
          />
          <DropdownInput
            className="mb-4"
            label="Material"
            value={material}
            onChange={(value) => setMaterial(value)}
            options={[
              { label: "PLA (₹10/g)", value: 1 },
              { label: "ABS (₹15/g)", value: 2 },
              { label: "TPU (₹25/g)", value: 3 },
              { label: "PETG (₹40/g)", value: 4 },
            ]}
          />
          <DropdownInput
            className="mb-4"
            label="Infill %"
            value={infill}
            onChange={(value) => setInfill(value)}
            options={[
              { label: "10%", value: 1 },
              { label: "20%", value: 2 },
              { label: "30%", value: 3 },
              { label: "40%", value: 4 },
              { label: "50%", value: 5 },
              { label: "60%", value: 6 },
              { label: "70%", value: 7 },
              { label: "80%", value: 8 },
              { label: "90%", value: 9 },
              { label: "100%", value: 10 },
            ]}
          />
          <ColorSelector value={color} onChange={(value) => setColor(value)} />
          <CustomInput
            className="mb-4"
            label="Quantity"
            value={quantity}
            onChange={handleQuantityChange}
            onBlur={handleQuantityBlur}
          />
          <DropdownInput
            className="mb-4"
            label="Shipping"
            value={shipping}
            onChange={(value) => setShipping(value)}
            options={[
              { label: "Standard (5-7 days)", value: 1 },
              { label: "Express (2-3 days) +50%", value: 2 },
              { label: "Same Day (1-2 days) +100%", value: 3 },
            ]}
          />

          <div className="mt-6 border border-yellow-500 rounded-xl p-4 sm:p-5 w-full max-w-sm">
            <h3 className="text-yellow-400 font-bold text-center mb-4">
              Price Breakdown
            </h3>

            <div className="flex justify-between text-sm mb-2">
              <span>Material Cost:</span>
              <span>₹{materialCost}</span>
            </div>

            <div className="flex justify-between text-sm mb-2">
              <span>Infill Adjustment:</span>
              <span>₹{infillCost}</span>
            </div>

            <div className="flex justify-between text-sm mb-2">
              <span>Quantity Multiplier:</span>
              <span>x{quantity}</span>
            </div>

            <div className="flex justify-between text-sm mb-2">
              <span>Delivery:</span>
              <span>₹{deliveryCost}</span>
            </div>

            <hr className="my-3 border-yellow-500" />

            <div className="flex justify-between font-bold text-lg">
              <span>TOTAL:</span>
              <span>₹{estimatedPrice}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
    // </>
  );
};

export default Stl;
