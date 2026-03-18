/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import ChromaticDispersion from './components/ChromaticDispersion';
import QuantumFoam from './components/QuantumFoam';
import HypercomplexFractal from './components/HypercomplexFractal';
import QuaternionJulia from './components/QuaternionJulia';
import MagneticPlasma from './components/MagneticPlasma';
import TokamakPlasma from './components/TokamakPlasma';
import QuantumMandelbulb from './components/QuantumMandelbulb';
import ApollonianGasket from './components/ApollonianGasket';
import { Settings2, MonitorPlay, Camera, CameraOff } from 'lucide-react';
import { useMotionTracking } from './hooks/useMotionTracking';

export default function App() {
  const [activeTab, setActiveTab] = useState<'chromatic' | 'quantum' | 'hypercomplex' | 'quaternion' | 'plasma' | 'tokamak' | 'mandelbulb' | 'apollonian'>('mandelbulb');
  const { motion, isActive: isCameraActive, startTracking, stopTracking } = useMotionTracking();

  // Chromatic Dispersion State
  const [shapeHeight, setShapeHeight] = useState(0.4);
  const [sliceWidth, setSliceWidth] = useState(0.1);
  const [sliceSpacing, setSliceSpacing] = useState(0.05);
  const [lightColor, setLightColor] = useState('#ffffff');
  const [bgColor, setBgColor] = useState('#050505');
  const [invertColors, setInvertColors] = useState(false);

  // Quantum Foam State
  const [qfScale, setQfScale] = useState(2.5);
  const [qfDistortion, setQfDistortion] = useState(0.8);
  const [qfThickness, setQfThickness] = useState(0.1);
  const [qfColorCore, setQfColorCore] = useState('#ff0055');
  const [qfColorOuter, setQfColorOuter] = useState('#00ffff');

  // Hypercomplex Fractal State
  const [hcScale, setHcScale] = useState(2.8);
  const [hcMinRadius, setHcMinRadius] = useState(0.25);
  const [hcFixedRadius, setHcFixedRadius] = useState(1.5);
  const [hcColor, setHcColor] = useState('#ffaa00');

  // Quaternion Julia State
  const [qjWSlice, setQjWSlice] = useState(0.0);
  const [qjMorphSpeed, setQjMorphSpeed] = useState(1.0);
  const [qjColor, setQjColor] = useState('#00ffaa');

  // Magnetic Plasma State
  const [mpVorticity, setMpVorticity] = useState(1.5);
  const [mpTurbulence, setMpTurbulence] = useState(0.5);
  const [mpFlowSpeed, setMpFlowSpeed] = useState(0.5);
  const [mpColor, setMpColor] = useState('#44ff00');

  // Tokamak Plasma State
  const [tpTwist, setTpTwist] = useState(1.5);
  const [tpEnergy, setTpEnergy] = useState(0.8);
  const [tpColorCore, setTpColorCore] = useState('#000000');
  const [tpColorPlasma, setTpColorPlasma] = useState('#00ffcc');

  // Quantum Mandelbulb State
  const [qmPower, setQmPower] = useState(8.0);
  const [qmBailout, setQmBailout] = useState(2.0);
  const [qmColor1, setQmColor1] = useState('#ff0055');
  const [qmColor2, setQmColor2] = useState('#00aaff');

  // Apollonian Gasket State
  const [agFolding, setAgFolding] = useState(1.2);
  const [agComplexity, setAgComplexity] = useState(2.0);
  const [agColor1, setAgColor1] = useState('#ffaa00');
  const [agColor2, setAgColor2] = useState('#00ffaa');

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-100 font-sans overflow-hidden">
      {/* Sidebar Controls */}
      <div className="w-80 border-r border-zinc-800 bg-zinc-900/50 flex flex-col overflow-y-auto shrink-0">
        <div className="p-6 border-b border-zinc-800">
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <MonitorPlay className="w-5 h-5 text-emerald-400" />
            GenFX Studio
          </h1>
          <p className="text-sm text-zinc-400 mt-2">Real-time generative graphics</p>
        </div>

        <div className="p-6 flex-1">
          {activeTab === 'chromatic' && (
            <div className="space-y-6">
              <h2 className="text-sm font-medium text-zinc-300 uppercase tracking-wider flex items-center gap-2">
                <Settings2 className="w-4 h-4" />
                Chromatic Dispersion
              </h2>
              
              <div className="space-y-4">
                <ControlGroup label="Shape Height" value={shapeHeight.toFixed(2)}>
                  <input type="range" min="0.1" max="1.0" step="0.01" value={shapeHeight} onChange={e => setShapeHeight(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>
                
                <ControlGroup label="Slice Width" value={sliceWidth.toFixed(3)}>
                  <input type="range" min="0.01" max="0.5" step="0.01" value={sliceWidth} onChange={e => setSliceWidth(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>

                <ControlGroup label="Slice Spacing" value={sliceSpacing.toFixed(3)}>
                  <input type="range" min="0.01" max="0.5" step="0.01" value={sliceSpacing} onChange={e => setSliceSpacing(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>

                <ControlGroup label="Light Color">
                  <input type="color" value={lightColor} onChange={e => setLightColor(e.target.value)} className="w-full h-10 rounded cursor-pointer bg-zinc-800 border-none" />
                </ControlGroup>

                <ControlGroup label="Background Color">
                  <input type="color" value={bgColor} onChange={e => setBgColor(e.target.value)} className="w-full h-10 rounded cursor-pointer bg-zinc-800 border-none" />
                </ControlGroup>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" checked={invertColors} onChange={e => setInvertColors(e.target.checked)} className="w-4 h-4 accent-emerald-500 rounded bg-zinc-800 border-zinc-700" />
                  <span className="text-sm text-zinc-300">Invert Colors</span>
                </label>
              </div>
            </div>
          )}

          {activeTab === 'quantum' && (
            <div className="space-y-6">
              <h2 className="text-sm font-medium text-zinc-300 uppercase tracking-wider flex items-center gap-2">
                <Settings2 className="w-4 h-4" />
                Quantum Foam (4D SDF)
              </h2>
              
              <div className="space-y-4">
                <ControlGroup label="Frequency Scale" value={qfScale.toFixed(1)}>
                  <input type="range" min="1.0" max="5.0" step="0.1" value={qfScale} onChange={e => setQfScale(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>
                
                <ControlGroup label="Domain Distortion" value={qfDistortion.toFixed(2)}>
                  <input type="range" min="0.0" max="2.0" step="0.05" value={qfDistortion} onChange={e => setQfDistortion(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>

                <ControlGroup label="Surface Thickness" value={qfThickness.toFixed(2)}>
                  <input type="range" min="0.0" max="1.0" step="0.05" value={qfThickness} onChange={e => setQfThickness(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>

                <ControlGroup label="Core Glow Color">
                  <input type="color" value={qfColorCore} onChange={e => setQfColorCore(e.target.value)} className="w-full h-10 rounded cursor-pointer bg-zinc-800 border-none" />
                </ControlGroup>

                <ControlGroup label="Outer Shell Color">
                  <input type="color" value={qfColorOuter} onChange={e => setQfColorOuter(e.target.value)} className="w-full h-10 rounded cursor-pointer bg-zinc-800 border-none" />
                </ControlGroup>
              </div>
            </div>
          )}

          {activeTab === 'hypercomplex' && (
            <div className="space-y-6">
              <h2 className="text-sm font-medium text-zinc-300 uppercase tracking-wider flex items-center gap-2">
                <Settings2 className="w-4 h-4" />
                Hypercomplex Mandelbox
              </h2>
              
              <div className="space-y-4">
                <ControlGroup label="Box Scale" value={hcScale.toFixed(2)}>
                  <input type="range" min="1.5" max="3.5" step="0.05" value={hcScale} onChange={e => setHcScale(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>
                
                <ControlGroup label="Min Fold Radius²" value={hcMinRadius.toFixed(2)}>
                  <input type="range" min="0.1" max="1.0" step="0.05" value={hcMinRadius} onChange={e => setHcMinRadius(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>
                
                <ControlGroup label="Fixed Fold Radius²" value={hcFixedRadius.toFixed(2)}>
                  <input type="range" min="1.0" max="3.0" step="0.05" value={hcFixedRadius} onChange={e => setHcFixedRadius(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>

                <ControlGroup label="Base Color">
                  <input type="color" value={hcColor} onChange={e => setHcColor(e.target.value)} className="w-full h-10 rounded cursor-pointer bg-zinc-800 border-none" />
                </ControlGroup>
              </div>
            </div>
          )}

          {activeTab === 'quaternion' && (
            <div className="space-y-6">
              <h2 className="text-sm font-medium text-zinc-300 uppercase tracking-wider flex items-center gap-2">
                <Settings2 className="w-4 h-4" />
                4D Quaternion Julia Set
              </h2>
              
              <div className="space-y-4">
                <ControlGroup label="4th Dimension Slice (W)" value={qjWSlice.toFixed(2)}>
                  <input type="range" min="-1.0" max="1.0" step="0.01" value={qjWSlice} onChange={e => setQjWSlice(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>
                
                <ControlGroup label="Morph Speed" value={qjMorphSpeed.toFixed(2)}>
                  <input type="range" min="0.0" max="3.0" step="0.05" value={qjMorphSpeed} onChange={e => setQjMorphSpeed(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>

                <ControlGroup label="Fractal Color">
                  <input type="color" value={qjColor} onChange={e => setQjColor(e.target.value)} className="w-full h-10 rounded cursor-pointer bg-zinc-800 border-none" />
                </ControlGroup>
              </div>
            </div>
          )}

          {activeTab === 'plasma' && (
            <div className="space-y-6">
              <h2 className="text-sm font-medium text-zinc-300 uppercase tracking-wider flex items-center gap-2">
                <Settings2 className="w-4 h-4" />
                MHD Curl Noise Plasma
              </h2>
              
              <div className="space-y-4">
                <ControlGroup label="Vorticity Scale" value={mpVorticity.toFixed(2)}>
                  <input type="range" min="0.5" max="5.0" step="0.1" value={mpVorticity} onChange={e => setMpVorticity(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>
                
                <ControlGroup label="Turbulence" value={mpTurbulence.toFixed(2)}>
                  <input type="range" min="0.1" max="0.9" step="0.05" value={mpTurbulence} onChange={e => setMpTurbulence(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>

                <ControlGroup label="Flow Speed" value={mpFlowSpeed.toFixed(2)}>
                  <input type="range" min="0.0" max="2.0" step="0.05" value={mpFlowSpeed} onChange={e => setMpFlowSpeed(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>

                <ControlGroup label="Plasma Color">
                  <input type="color" value={mpColor} onChange={e => setMpColor(e.target.value)} className="w-full h-10 rounded cursor-pointer bg-zinc-800 border-none" />
                </ControlGroup>
              </div>
            </div>
          )}

          {activeTab === 'tokamak' && (
            <div className="space-y-6">
              <h2 className="text-sm font-medium text-zinc-300 uppercase tracking-wider flex items-center gap-2">
                <Settings2 className="w-4 h-4" />
                MHD Tokamak Core
              </h2>
              
              <div className="space-y-4">
                <ControlGroup label="Magnetic Twist" value={tpTwist.toFixed(2)}>
                  <input type="range" min="0.5" max="3.0" step="0.1" value={tpTwist} onChange={e => setTpTwist(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>
                
                <ControlGroup label="Plasma Energy" value={tpEnergy.toFixed(2)}>
                  <input type="range" min="0.1" max="2.0" step="0.05" value={tpEnergy} onChange={e => setTpEnergy(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>

                <ControlGroup label="Core Color">
                  <input type="color" value={tpColorCore} onChange={e => setTpColorCore(e.target.value)} className="w-full h-10 rounded cursor-pointer bg-zinc-800 border-none" />
                </ControlGroup>

                <ControlGroup label="Plasma Color">
                  <input type="color" value={tpColorPlasma} onChange={e => setTpColorPlasma(e.target.value)} className="w-full h-10 rounded cursor-pointer bg-zinc-800 border-none" />
                </ControlGroup>
              </div>
            </div>
          )}

          {activeTab === 'mandelbulb' && (
            <div className="space-y-6">
              <h2 className="text-sm font-medium text-zinc-300 uppercase tracking-wider flex items-center gap-2">
                <Settings2 className="w-4 h-4" />
                Quantum Mandelbulb
              </h2>
              
              <div className="space-y-4">
                <ControlGroup label="Fractal Power (N)" value={qmPower.toFixed(1)}>
                  <input type="range" min="2.0" max="16.0" step="0.1" value={qmPower} onChange={e => setQmPower(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>
                
                <ControlGroup label="Bailout Radius" value={qmBailout.toFixed(2)}>
                  <input type="range" min="1.0" max="5.0" step="0.1" value={qmBailout} onChange={e => setQmBailout(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>

                <ControlGroup label="Color 1">
                  <input type="color" value={qmColor1} onChange={e => setQmColor1(e.target.value)} className="w-full h-10 rounded cursor-pointer bg-zinc-800 border-none" />
                </ControlGroup>

                <ControlGroup label="Color 2">
                  <input type="color" value={qmColor2} onChange={e => setQmColor2(e.target.value)} className="w-full h-10 rounded cursor-pointer bg-zinc-800 border-none" />
                </ControlGroup>
              </div>
            </div>
          )}

          {activeTab === 'apollonian' && (
            <div className="space-y-6">
              <h2 className="text-sm font-medium text-zinc-300 uppercase tracking-wider flex items-center gap-2">
                <Settings2 className="w-4 h-4" />
                Apollonian Gasket
              </h2>
              
              <div className="space-y-4">
                <ControlGroup label="Inversion Folding" value={agFolding.toFixed(2)}>
                  <input type="range" min="0.5" max="2.0" step="0.05" value={agFolding} onChange={e => setAgFolding(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>
                
                <ControlGroup label="Orbit Complexity" value={agComplexity.toFixed(2)}>
                  <input type="range" min="0.1" max="5.0" step="0.1" value={agComplexity} onChange={e => setAgComplexity(parseFloat(e.target.value))} className="w-full accent-emerald-500" />
                </ControlGroup>

                <ControlGroup label="Color 1">
                  <input type="color" value={agColor1} onChange={e => setAgColor1(e.target.value)} className="w-full h-10 rounded cursor-pointer bg-zinc-800 border-none" />
                </ControlGroup>

                <ControlGroup label="Color 2">
                  <input type="color" value={agColor2} onChange={e => setAgColor2(e.target.value)} className="w-full h-10 rounded cursor-pointer bg-zinc-800 border-none" />
                </ControlGroup>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col relative bg-black min-w-0">
        
        {/* Camera Toggle */}
        <div className="absolute top-6 right-6 z-20">
          <button
            onClick={isCameraActive ? stopTracking : startTracking}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all shadow-lg ${
              isCameraActive 
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/50 hover:bg-emerald-500/30' 
                : 'bg-zinc-900/80 text-zinc-400 border border-zinc-800 hover:text-zinc-200 hover:bg-zinc-800/80 backdrop-blur-md'
            }`}
          >
            {isCameraActive ? <Camera className="w-4 h-4" /> : <CameraOff className="w-4 h-4" />}
            {isCameraActive ? 'Tracking Active' : 'Enable Camera Input'}
          </button>
        </div>

        {/* Tabs */}
        <div className="absolute top-6 left-1/2 -translate-x-1/2 z-10 flex bg-zinc-900/80 backdrop-blur-md p-1 rounded-full border border-zinc-800 shadow-2xl max-w-[90%] overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('mandelbulb')}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === 'mandelbulb' 
                ? 'bg-zinc-800 text-white shadow-sm' 
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
            }`}
          >
            Quantum Mandelbulb
          </button>
          <button
            onClick={() => setActiveTab('apollonian')}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === 'apollonian' 
                ? 'bg-zinc-800 text-white shadow-sm' 
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
            }`}
          >
            Apollonian Gasket
          </button>
          <button
            onClick={() => setActiveTab('tokamak')}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === 'tokamak' 
                ? 'bg-zinc-800 text-white shadow-sm' 
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
            }`}
          >
            Tokamak Core
          </button>
          <button
            onClick={() => setActiveTab('plasma')}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === 'plasma' 
                ? 'bg-zinc-800 text-white shadow-sm' 
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
            }`}
          >
            Magnetic Plasma
          </button>
          <button
            onClick={() => setActiveTab('quaternion')}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === 'quaternion' 
                ? 'bg-zinc-800 text-white shadow-sm' 
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
            }`}
          >
            4D Quaternion
          </button>
          <button
            onClick={() => setActiveTab('quantum')}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === 'quantum' 
                ? 'bg-zinc-800 text-white shadow-sm' 
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
            }`}
          >
            Quantum Foam
          </button>
          <button
            onClick={() => setActiveTab('hypercomplex')}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === 'hypercomplex' 
                ? 'bg-zinc-800 text-white shadow-sm' 
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
            }`}
          >
            Hypercomplex
          </button>
          <button
            onClick={() => setActiveTab('chromatic')}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === 'chromatic' 
                ? 'bg-zinc-800 text-white shadow-sm' 
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
            }`}
          >
            Chromatic
          </button>
        </div>

        {/* Canvas Area */}
        <div className="flex-1 w-full h-full">
          {activeTab === 'chromatic' && (
            <ChromaticDispersion
              shapeHeight={shapeHeight}
              sliceWidth={sliceWidth}
              sliceSpacing={sliceSpacing}
              lightColor={lightColor}
              bgColor={bgColor}
              invertColors={invertColors}
              motion={motion}
            />
          )}
          {activeTab === 'quantum' && (
            <QuantumFoam
              scale={qfScale}
              distortion={qfDistortion}
              thickness={qfThickness}
              colorCore={qfColorCore}
              colorOuter={qfColorOuter}
              motion={motion}
            />
          )}
          {activeTab === 'hypercomplex' && (
            <HypercomplexFractal
              scale={hcScale}
              minRadius2={hcMinRadius}
              fixedRadius2={hcFixedRadius}
              color={hcColor}
              motion={motion}
            />
          )}
          {activeTab === 'quaternion' && (
            <QuaternionJulia
              wSlice={qjWSlice}
              morphSpeed={qjMorphSpeed}
              color={qjColor}
              motion={motion}
            />
          )}
          {activeTab === 'tokamak' && (
            <TokamakPlasma
              twist={tpTwist}
              energy={tpEnergy}
              colorCore={tpColorCore}
              colorPlasma={tpColorPlasma}
              motion={motion}
            />
          )}
          {activeTab === 'plasma' && (
            <MagneticPlasma
              vorticityScale={mpVorticity}
              turbulence={mpTurbulence}
              flowSpeed={mpFlowSpeed}
              color={mpColor}
              motion={motion}
            />
          )}
          {activeTab === 'mandelbulb' && (
            <QuantumMandelbulb
              power={qmPower}
              bailout={qmBailout}
              color1={qmColor1}
              color2={qmColor2}
              motion={motion}
            />
          )}
          {activeTab === 'apollonian' && (
            <ApollonianGasket
              folding={agFolding}
              complexity={agComplexity}
              color1={agColor1}
              color2={agColor2}
              motion={motion}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function ControlGroup({ label, value, children }: { label: string, value?: string | number, children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <label className="text-xs font-medium text-zinc-400">{label}</label>
        {value !== undefined && <span className="text-xs font-mono text-zinc-500">{value}</span>}
      </div>
      {children}
    </div>
  );
}
