import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import OtpVerification from "@/components/OtpVerification";
import client from "@/api/client";

const VoterRegister = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState("register");
  const [isLoading, setIsLoading] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [userId, setUserId] = useState(null);

  // Dropdown Data
  const [provinces, setProvinces] = useState([]);
  const [cities, setCities] = useState([]);
  const [areas, setAreas] = useState([]);

  // State
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    cnic: "",
    password: "",
    province: "",
    city: "",
    area: ""
  });

  // Fetch Data on Load
  useEffect(() => {
    const fetchData = async () => {
      setDataLoading(true);
      try {
        // Use Promise.allSettled to ensure one failure doesn't crash the whole block immediately without feedback
        const results = await Promise.allSettled([
          client.get('/public/province'),
          client.get('/public/cities'),
          client.get('/public/areas')
        ]);

        const [provResult, cityResult, areaResult] = results;

        if (provResult.status === 'fulfilled') {
          setProvinces(Array.isArray(provResult.value.data) ? provResult.value.data : []);
        } else {
          console.error("Provinces fetch failed", provResult.reason);
          toast.error("Failed to load provinces. Please check your connection.");
        }

        if (cityResult.status === 'fulfilled') {
          setCities(Array.isArray(cityResult.value.data) ? cityResult.value.data : []);
        }

        if (areaResult.status === 'fulfilled') {
          setAreas(Array.isArray(areaResult.value.data) ? areaResult.value.data : []);
        }

      } catch (error) {
        console.error("Unexpected error loading location data", error);
        toast.error("An unexpected error occurred loading data.");
      } finally {
        setDataLoading(false);
      }
    };
    fetchData();
  }, []);

  // --- FILTERING LOGIC ---
  const filteredCities = cities.filter(c => String(c.provinceid) === String(formData.province));
  const filteredAreas = areas.filter(a => String(a.cityid) === String(formData.city));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    // Find names based on IDs selected
    const selectedProvince = provinces.find(p => String(p.id) === String(formData.province));
    const selectedCity = cities.find(c => String(c.id) === String(formData.city));
    const selectedArea = areas.find(a => String(a.id) === String(formData.area));

    if (!selectedProvince || !selectedCity || !selectedArea) {
      toast.error("Please select a valid location.");
      setIsLoading(false);
      return;
    }

    // Construct payload
    const payload = {
      name: formData.name,
      email: formData.email,
      cnic: formData.cnic,
      password: formData.password,
      province: selectedProvince.name,
      city: selectedCity.name,
      area: selectedArea.name
    };

    try {
      const res = await client.post('/users/account/create', payload);
      setUserId(res.data.userId);
      setStep("otp");
      toast.success("Account created! Please verify OTP.");
    } catch (error) {
      console.error(error);
      // @ts-ignore
      toast.error(error.response?.data?.error || "Registration failed");
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpVerify = async (otp) => {
    setIsLoading(true);
    try {
      await client.post('/users/account/verify', { userId, otp });
      toast.success("Verified successfully!");
      navigate("/voter-login");
    } catch (error) {
      // @ts-ignore
      toast.error(error.response?.data?.error || "Invalid Code");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <Navbar />
      
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <Card className="w-full max-w-lg shadow-lg">
          <CardHeader className="text-center space-y-1">
            <CardTitle className="text-3xl font-bold text-primary">Voter Registration</CardTitle>
            <CardDescription>Enter your details to create a secure voting account</CardDescription>
          </CardHeader>
          
          <CardContent>
            {step === "register" ? (
              <form onSubmit={handleSubmit} className="space-y-5">
                
                {/* Personal Details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Full Name</Label>
                    <Input 
                      id="name"
                      placeholder="John Doe"
                      value={formData.name} 
                      onChange={(e) => setFormData({...formData, name: e.target.value})} 
                      required 
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="cnic">CNIC</Label>
                    <Input 
                      id="cnic"
                      value={formData.cnic} 
                      onChange={(e) => setFormData({...formData, cnic: e.target.value})} 
                      placeholder="42101-XXXXXXX-X" 
                      required 
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <Input 
                    id="email"
                    type="email" 
                    placeholder="voter@example.com"
                    value={formData.email} 
                    onChange={(e) => setFormData({...formData, email: e.target.value})} 
                    required 
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input 
                    id="password"
                    type="password" 
                    value={formData.password} 
                    onChange={(e) => setFormData({...formData, password: e.target.value})} 
                    required 
                  />
                </div>

                <div className="h-px bg-gray-200 my-4" />

                {/* Location Details */}
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Province</Label>
                    <Select 
                      value={formData.province}
                      onValueChange={(v) => setFormData({...formData, province: v, city: "", area: ""})}
                      disabled={dataLoading}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={dataLoading ? "Loading data..." : (provinces.length ? "Select Province" : "No provinces found")} />
                      </SelectTrigger>
                      <SelectContent>
                        {provinces.map(p => (
                          <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>City</Label>
                      <Select 
                        disabled={!formData.province} 
                        value={formData.city}
                        onValueChange={(v) => setFormData({...formData, city: v, area: ""})}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select City" />
                        </SelectTrigger>
                        <SelectContent>
                          {filteredCities.map(c => (
                            <SelectItem key={c.id} value={String(c.id)}>
                              {c.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>Area</Label>
                      <Select 
                        disabled={!formData.city} 
                        value={formData.area}
                        onValueChange={(v) => setFormData({...formData, area: v})}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select Area" />
                        </SelectTrigger>
                        <SelectContent>
                          {filteredAreas.length > 0 ? (
                            filteredAreas.map(a => (
                              // We store the ID in state, but we will swap it for NAME in handleSubmit
                              <SelectItem key={a.id} value={String(a.id)}>{a.name}</SelectItem>
                            ))
                          ) : (
                            <div className="p-2 text-sm text-muted-foreground text-center">No areas found</div>
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                <Button className="w-full text-lg py-6 mt-4" disabled={isLoading || dataLoading}>
                  {isLoading ? "Processing..." : "Register Account"}
                </Button>
              </form>
            ) : (
              <OtpVerification 
                email={formData.email} 
                onVerify={handleOtpVerify} 
                onResend={() => client.post('/public/resend/otp', { userId, email: formData.email })} 
                isLoading={isLoading} 
              />
            )}
          </CardContent>
        </Card>
      </div>
      <Footer />
    </div>
  );
};

export default VoterRegister;