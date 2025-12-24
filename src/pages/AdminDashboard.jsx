import { useState, useEffect } from "react";
import { 
  LayoutDashboard, 
  CalendarCheck, 
  Upload, 
  ShieldCheck, 
  AlertTriangle, 
  CheckCircle, 
  StopCircle,LogOut,
  Users,
  Flag,Eye, 
  UserCheck,
  Search,
  Mail,
  Menu,ChevronLeft,
  ChevronRight,
  X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom"; 
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { toast } from "sonner";
import client from "@/api/client";
import { useElection } from "@/contexts/ElectionContext";

const AdminDashboard = () => {
  const { elections = [], createElection, endElection, verifyIntegrity, uploadBulkData } = useElection();

  const navigate = useNavigate();
  const { logout } = useAuth(); // Destructure logout from your AuthContext

  const handleLogout = () => {
    logout(); 
    navigate('/'); 
  };
  // --- STATE ---
  const [activeTab, setActiveTab] = useState("dashboard");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Data States
  const [stats, setStats] = useState({});
  const [logs, setLogs] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [voters, setVoters] = useState([]);
  const [parties, setParties] = useState([]);
  const [provincesList, setProvincesList] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedCandidate, setSelectedCandidate] = useState(null); // Ensure this exists
  const ITEMS_PER_PAGE = 10;
  // Search State
  const [searchQuery, setSearchQuery] = useState("");

  // Loading States
  const [loading, setLoading] = useState(false);

  // Bulk Upload State
  const [csvFile, setCsvFile] = useState(null);
  const [bulkType, setBulkType] = useState("provinces");

  // Forms
  const [newElection, setNewElection] = useState({
    title: "",
    type: "National",
    startDate: "",
    endDate: "",
    province: ""
  });

  // --- EFFECTS ---
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [statsRes, logsRes, provRes] = await Promise.all([
          client.get("/public/dashboard/stats").catch(() => ({ data: {} })),
          client.get("/admin/recent-activity").catch(() => ({ data: [] })),
          client.get("/public/province").catch(() => ({ data: [] }))
        ]);
        setStats(statsRes.data || {});
        setLogs(Array.isArray(logsRes.data) ? logsRes.data : []);
        setProvincesList(Array.isArray(provRes.data) ? provRes.data : []);
      } catch (e) {
        console.error("Init Fetch Error:", e);
      }
    };
    fetchInitialData();
  }, []);
  useEffect(() => {
    const loadTabData = async () => {
      setLoading(true);
      try {
        if (activeTab === "parties") {
          const res = await client.get("public/parties").catch(() => ({ data: [] }));
          setParties(res.data || []);
        } 
        else if (activeTab === "candidates") {
          // --- FIXED: Server-side pagination ---
          const res = await client.get(`/admin/parties/candidates/aggregated?page=${currentPage}&limit=${ITEMS_PER_PAGE}`);
          
          const { data: groupedData, meta } = res.data;
          
          // Update total pages based on backend response
          setTotalPages(meta?.totalPages || 1);

          // Flatten the nested data
          const flatList = (groupedData || []).flatMap(party => 
            (party.candidates || []).map(candidate => ({
              ...candidate,
              partyName: party.name,
              partyAbbr: party.abbreviation,
              partyLogo: party.logo
            }))
          );

          setCandidates(flatList);
        } 
        else if (activeTab === "voters") {
          const res = await client.get(`/admin/fetch/users?page=${currentPage}&limit=${ITEMS_PER_PAGE}`);
          const { data, meta } = res.data;
        
          setVoters(data || []);
          setTotalPages(meta?.totalPages || 1);        }
      } catch (error) {
        console.error(`Error loading ${activeTab}:`, error);
        toast.error("Could not load data. Please check connection.");
      } finally {
        setLoading(false);
      }
    };

    if (["candidates", "parties", "voters"].includes(activeTab)) {
      loadTabData();
    }
    // Dependency array now includes currentPage
  }, [activeTab, currentPage]);

  // --- HANDLERS ---
  const handleCreateElection = (e) => {
    e.preventDefault();
    if (newElection.type === "Provincial" && !newElection.province) {
      toast.error("Please select a province for Provincial elections.");
      return;
    }
    createElection?.(newElection);
    setNewElection({ title: "", type: "National", startDate: "", endDate: "", province: "" });
  };

  const handleBulkUpload = () => {
    if (!csvFile) return toast.error("Please select a file");
    const reader = new FileReader();
    reader.onload = (e) => uploadBulkData?.(bulkType, e.target.result);
    reader.readAsText(csvFile);
  };

  const handleVerify = async (id) => {
    try {
      const result = await verifyIntegrity?.(id);
      if (result) {
        if (result.status === "Secure" || result.status === "Clean") {
          toast.success(result.message, { icon: <CheckCircle className="text-green-500" /> });
        } else {
          toast.error(result.message, { icon: <AlertTriangle className="text-red-500" /> });
        }
      }
    } catch (err) {
      console.error("Verify error:", err);
      toast.error("Verification failed.");
    }
  };

  // Filter logic
  const getFilteredList = (list, fields = []) => {
    if (!searchQuery) return list;
    const lower = searchQuery.toLowerCase();
    return (list || []).filter(item =>
      fields.some(field => String(item[field] || "").toLowerCase().includes(lower))
    );
  };

  // --- SUBCOMPONENTS ---
  const SidebarContent = () => (
    <div className="flex flex-col h-full min-h-0">
      <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
        {[
          { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
          { id: "elections", label: "Elections", icon: CalendarCheck },
          { id: "parties", label: "Parties", icon: Flag },
          { id: "candidates", label: "Candidates", icon: UserCheck },
          { id: "voters", label: "Voters", icon: Users },
          { id: "bulk", label: "Bulk Upload", icon: Upload }
        ].map((item) => {
          const ActiveIcon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <Button
              key={item.id}
              variant={isActive ? "secondary" : "ghost"}
              className={`w-full justify-start rounded-md ${isActive ? "bg-primary/10 text-primary font-semibold" : "text-muted-foreground"}`}
              onClick={() => { 
                setActiveTab(item.id); 
                setCurrentPage(1); // Resets pagination when switching tabs
                setIsMobileMenuOpen(false); 
              }}
              aria-current={isActive ? "page" : undefined}
            >
              <ActiveIcon className="mr-3 h-5 w-5" />
              {item.label}
            </Button>
          );
        })}
      </nav>
      
      <div className="p-4 border-t text-xs text-muted-foreground">
      <Button 
          variant="ghost" 
          className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10"
          onClick={handleLogout}
        >
          <LogOut className="mr-3 h-5 w-5" />
          Logout
        </Button>
        <div className="mb-2">Quick Stats</div>
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col">
            <span className="text-2xl font-bold">{stats.totalVoters || 0}</span>
            <span className="text-muted-foreground text-xs">Voters</span>
          </div>
          <div className="flex flex-col">
            <span className="text-2xl font-bold">{stats.totalParties || 0}</span>
            <span className="text-muted-foreground text-xs">Parties</span>
          </div>
        </div>
      </div>
    </div>
  );

  const StatCard = ({ title, value, icon: Icon, color }) => (
    <Card className="border-l-4 shadow-sm hover:shadow-md transition-all" style={{ borderLeftColor: color }}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
      </CardContent>
    </Card>
  );

  // --- RENDER VIEWS ---
  const renderElections = () => (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-2xl font-bold tracking-tight">Manage Elections</h2>
        <Dialog>
          <DialogTrigger asChild>
            <Button className="w-full sm:w-auto">Create Election</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>New Election Session</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreateElection} className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label>Election Title</Label>
                <Input
                  value={newElection.title}
                  onChange={e => setNewElection({ ...newElection, title: e.target.value })}
                  placeholder="General Election 2025"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Seat Type</Label>
                <Select
                  onValueChange={v => setNewElection({ ...newElection, type: v, province: v === "National" ? "" : newElection.province })}
                  defaultValue="National"
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="National">National Assembly</SelectItem>
                    <SelectItem value="Provincial">Provincial Assembly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {newElection.type === "Provincial" && (
                <div className="space-y-2 animate-in fade-in slide-in-from-top-1">
                  <Label>Select Province</Label>
                  <Select
                    onValueChange={v => setNewElection({ ...newElection, province: v })}
                    value={newElection.province}
                  >
                    <SelectTrigger><SelectValue placeholder="Choose Province" /></SelectTrigger>
                    <SelectContent>
                      {provincesList.map((p) => (
                        <SelectItem key={p.id} value={p.name}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Start Date</Label>
                  <Input type="date" required onChange={e => setNewElection({ ...newElection, startDate: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>End Date</Label>
                  <Input type="date" required onChange={e => setNewElection({ ...newElection, endDate: e.target.value })} />
                </div>
              </div>
              <Button type="submit" className="w-full">Create Session</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="overflow-hidden border shadow-sm">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Scope</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(elections || []).map(e => {
                const type = e.seatType || e.seattype || e.type;
                const provinceName = e.province || e.provincename;
                return (
                  <TableRow key={e.id}>
                    <TableCell className="font-medium">{e.name}</TableCell>
                    <TableCell>
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                        <Badge variant="outline">{type}</Badge>
                        {type === "Provincial" && (
                          <span className="text-xs text-muted-foreground capitalize">{provinceName}</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={e.status === "Active" ? "bg-green-100 text-green-800 hover:bg-green-200" : "bg-gray-100 text-gray-800 hover:bg-gray-200"}>
                        {e.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="sm" onClick={() => handleVerify(e.id)} title="Verify Integrity" aria-label={`Verify election ${e.name}`}>
                          <ShieldCheck className="h-4 w-4 text-blue-600" />
                        </Button>
                        {e.status === "Active" && (
                          <Button variant="ghost" size="sm" onClick={() => endElection?.(e.id)} title="End Election" className="text-destructive hover:text-destructive hover:bg-destructive/10" aria-label={`End election ${e.name}`}>
                            <StopCircle className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {(elections || []).length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">No elections available</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
  const renderCandidates = () => {
    const filteredCandidates = getFilteredList(candidates, ["name", "cnic", "partyName"]);
    
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
          <h2 className="text-2xl font-bold tracking-tight">Candidates Database</h2>
          <div className="relative w-full sm:w-auto">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9 w-full sm:w-64 h-10"
              placeholder="Search candidates..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search candidates"
            />
          </div>
        </div>

        <Card className="border shadow-sm">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Candidate</TableHead>
                  <TableHead>Party Affiliation</TableHead>
                  <TableHead>CNIC</TableHead>
                  <TableHead className="w-[100px] text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={4} className="text-center py-8">Loading...</TableCell></TableRow>
                ) : filteredCandidates.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-center py-12 text-muted-foreground">No candidates found</TableCell></TableRow>
                ) : (
                  filteredCandidates.map((c, idx) => (
                    <TableRow key={c.id || idx}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-full bg-secondary overflow-hidden border flex items-center justify-center flex-shrink-0">
                            {c.imageUrl || c.imageurl ? (
                              <img src={c.imageUrl || c.imageurl} alt={c.name} className="w-full h-full object-cover" />
                            ) : (
                              <UserCheck className="h-5 w-5 text-muted-foreground" />
                            )}
                          </div>
                          <div>
                            <div className="font-semibold">{c.name}</div>
                            <div className="text-xs text-muted-foreground">{c.email}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {c.partyAbbr && <Badge variant="secondary" className="font-mono">{c.partyAbbr}</Badge>}
                          <span className="text-sm hidden sm:inline">{c.partyName || "Independent"}</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-sm">{c.cnic}</TableCell>
                      <TableCell className="text-right">
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              onClick={() => setSelectedCandidate(c)}
                            >
                              <Eye className="h-4 w-4 text-primary" />
                            </Button>
                          </DialogTrigger>
                          {/* VIEW DETAILS MODAL */}
                          <DialogContent className="sm:max-w-lg">
                            <DialogHeader>
                              <DialogTitle>Candidate Profile</DialogTitle>
                            </DialogHeader>
                            {selectedCandidate && (
                              <div className="space-y-6 pt-4">
                                {/* Header Section */}
                                <div className="flex items-start gap-4">
                                  <div className="h-24 w-24 rounded-lg bg-secondary overflow-hidden border shadow-sm flex-shrink-0">
                                    {selectedCandidate.imageUrl || selectedCandidate.imageurl ? (
                                      <img src={selectedCandidate.imageUrl || selectedCandidate.imageurl} alt="Profile" className="w-full h-full object-cover" />
                                    ) : (
                                      <UserCheck className="h-10 w-10 text-muted-foreground m-auto mt-7" />
                                    )}
                                  </div>
                                  <div className="space-y-1">
                                    <h3 className="text-xl font-bold">{selectedCandidate.name}</h3>
                                    <div className="text-sm text-muted-foreground">{selectedCandidate.email}</div>
                                    <div className="flex items-center gap-2 mt-2">
                                      <Badge>{selectedCandidate.partyAbbr || "IND"}</Badge>
                                      <span className="text-sm text-muted-foreground">{selectedCandidate.partyName}</span>
                                    </div>
                                  </div>
                                </div>

                                {/* Details Grid */}
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                  <div className="p-3 bg-muted/30 rounded-lg">
                                    <div className="font-medium text-muted-foreground mb-1">CNIC Number</div>
                                    <div className="font-mono">{selectedCandidate.cnic}</div>
                                  </div>
                                  <div className="p-3 bg-muted/30 rounded-lg">
                                    <div className="font-medium text-muted-foreground mb-1">Database ID</div>
                                    <div className="font-mono truncate">{selectedCandidate.id}</div>
                                  </div>
                                </div>

                                {/* Manifesto Section */}
                                <div className="space-y-2">
                                  <Label className="text-base">Manifesto / Agenda</Label>
                                  <div className="p-4 bg-muted/30 rounded-lg text-sm leading-relaxed max-h-40 overflow-y-auto border">
                                    {selectedCandidate.manifesto || "No manifesto uploaded by this candidate."}
                                  </div>
                                </div>
                              </div>
                            )}
                          </DialogContent>
                        </Dialog>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <div className="flex items-center justify-end space-x-2 p-4 border-t">
              <div className="flex-1 text-sm text-muted-foreground">
                Page {currentPage} of {totalPages}
              </div>
              <div className="space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1 || loading}
                >
                  <ChevronLeft className="h-4 w-4 mr-2" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages || loading}
                >
                  Next
                  <ChevronRight className="h-4 w-4 ml-2" />
                </Button>
              </div>
            </div>
            {/* End of new block */}

          </div>
        </Card>
          </div>
    );
  };
  const renderVoters = () => {
    // Client-side search for the current page of voters
    const filteredVoters = getFilteredList(voters, ["name", "email", "cnic", "role"]);

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
          <h2 className="text-2xl font-bold tracking-tight">Voter Registry</h2>
          
          {/* Search Bar */}
          <div className="relative w-full sm:w-auto">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9 w-full sm:w-64 h-10"
              placeholder="Search voters..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search voters"
            />
          </div>
        </div>

        {/* Stats Card */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Card className="bg-primary/5 border-primary/20 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Registered</CardTitle>
            </CardHeader>
            <CardContent className="text-4xl font-bold text-primary">{stats.totalVoters || 0}</CardContent>
          </Card>
        </div>

        {/* Voters Table */}
        <Card className="border shadow-sm">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>User Info</TableHead>
                  <TableHead>CNIC</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8">Loading...</TableCell></TableRow>
                ) : filteredVoters.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-12 text-muted-foreground">No voters found</TableCell></TableRow>
                ) : (
                  filteredVoters.map((v) => (
                    <TableRow key={v.id}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{v.name}</span>
                          <span className="text-xs text-muted-foreground">{v.email}</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-sm">{v.cnic}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">
                          {v.role || "Voter"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {v.is_verified ? (
                          <Badge className="bg-green-100 text-green-800 hover:bg-green-200 border-green-200">Verified</Badge>
                        ) : (
                          <Badge variant="secondary">Unverified</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground">
                        {v.created_at ? new Date(v.created_at).toLocaleDateString() : "-"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>

            {/* Pagination Controls */}
            <div className="flex items-center justify-end space-x-2 p-4 border-t">
              <div className="flex-1 text-sm text-muted-foreground">
                Page {currentPage} of {totalPages}
              </div>
              <div className="space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1 || loading}
                >
                  <ChevronLeft className="h-4 w-4 mr-2" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages || loading}
                >
                  Next
                  <ChevronRight className="h-4 w-4 ml-2" />
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>
    );
  };

  const renderParties = () => {
    const filteredParties = getFilteredList(parties, ["name", "abbreviation", "email"]);
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
  <h2 className="text-2xl font-bold tracking-tight">Political Parties</h2>

  <div className="relative w-full sm:w-auto p-1">   
    <Search className="absolute left-6 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />

    <Input
      className="pl-10 w-full sm:w-64 h-10"
      placeholder="  Search parties..."
      value={searchQuery}
      onChange={(e) => setSearchQuery(e.target.value)}
      aria-label="Search parties"
    />
  </div>
</div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredParties.map((p) => (
            <Card key={p.id} className="overflow-hidden hover:shadow-lg transition-all duration-200 group border-t-4 border-t-primary">
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-lg border bg-white p-1 flex items-center justify-center shadow-sm">
                      {p.logo ? <img src={p.logo} alt={`${p.name} logo`} className="max-w-full max-h-full object-contain" /> : <Flag className="h-6 w-6 text-muted-foreground" />}
                    </div>
                    <div>
                      <CardTitle className="text-lg font-bold">{p.abbreviation}</CardTitle>
                      <CardDescription className="text-xs font-medium mt-0.5">{p.name}</CardDescription>
                    </div>
                  </div>
                  <Badge variant={p.approvalstatus === "Verified" ? "default" : "secondary"}>
                    {p.approvalstatus || "Pending"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 pt-2 border-t text-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground flex items-center gap-2"><Users className="h-4 w-4" /> Candidates</span>
                    <span className="font-semibold bg-secondary px-2 py-0.5 rounded">{p.candidate_count || (p.candidates ? p.candidates.length : 0)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground flex items-center gap-2"><Mail className="h-4 w-4" /> Contact</span>
                    <span className="truncate max-w-[150px]" title={p.email}>{p.email}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          {filteredParties.length === 0 && (
            <div className="col-span-full text-center py-8 text-muted-foreground">No parties found</div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col min-h-screen bg-background/95">
      {/* Top Navbar (sticky) */}
      <div className="sticky top-0 z-40 bg-background/80 backdrop-blur border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <div className="hidden md:block">
                <button
                  onClick={() => setActiveTab("dashboard")}
                  aria-label="Open dashboard"
                  className="inline-flex items-center gap-2"
                >
                  <ShieldCheck className="h-6 w-6 text-primary" />
                </button>
              </div>
              <div className="text-lg font-semibold hidden md:block">VoteSphere — Admin</div>
            </div>
            <div className="flex-1 px-4 sm:px-6 md:px-8">
  <div className="relative max-w-lg mx-auto">
    <Search
      className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
    />

    <Input
      placeholder="  Search across candidates, parties..."
      value={searchQuery}
      onChange={(e) => setSearchQuery(e.target.value)}
      className="pl-12 h-10"
      aria-label="Global search"
    />
  </div>
</div>

            <div className="flex items-center gap-3">

              {/* Mobile menu button */}
              <div className="md:hidden">
                <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
                  <SheetTrigger asChild>
                    <Button
                      size="icon"
                      aria-label="Open menu"
                      className="h-10 w-10 rounded-md"
                    >
                      {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="left" className="p-0 w-72">
                    <div className="h-full">
                      <div className="flex items-center justify-between p-4 border-b">
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="h-6 w-6 text-primary" />
                          <span className="font-semibold">Admin Panel</span>
                        </div>

                      </div>
                      <div className="p-4">
                        <SidebarContent />
                      </div>
                    </div>
                  </SheetContent>
                </Sheet>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden relative">

        {/* Main Content */}
        <main className="flex-1 md:ml-64 p-4 sm:p-6 lg:p-8 overflow-y-auto h-[calc(100vh-4rem)]">
          <div className="max-w-7xl mx-auto space-y-8 pb-20 md:pb-0">
            {activeTab === "dashboard" && (
              <div className="space-y-8 animate-in fade-in duration-500">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard title="Total Voters" value={stats.totalVoters || 0} icon={Users} color="#3b82f6" />
                  <StatCard title="Active Elections" value={stats.activeElections || 0} icon={CalendarCheck} color="#10b981" />
                  <StatCard title="Registered Parties" value={stats.totalParties || 0} icon={Flag} color="#8b5cf6" />
                  <StatCard title="Candidates" value={stats.totalCandidates || 0} icon={UserCheck} color="#f59e0b" />
                </div>

                <Card className="shadow-md border-border/50">
                  <CardHeader>
                    <CardTitle>System Activity Log</CardTitle>
                    <CardDescription>Recent administrative actions and system events</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="max-h-[400px] overflow-y-auto pr-2 space-y-1 scrollbar-thin scrollbar-thumb-secondary">
                      {(logs || []).map((l, i) => (
                        <div key={i} className="flex flex-col sm:flex-row justify-between text-sm p-3 rounded hover:bg-secondary/50 transition-colors border-b last:border-0 border-border/50">
                          <span className="flex gap-2 items-start">
                            <Badge variant="outline" className="mt-0.5 font-mono text-xs shrink-0">{l.actor}</Badge>
                            <span>{l.message}</span>
                          </span>
                          <span className="text-muted-foreground text-xs mt-1 sm:mt-0 tabular-nums whitespace-nowrap">{new Date(l.createdAt || l.timestamp || Date.now()).toLocaleString()}</span>
                        </div>
                      ))}
                      {(logs || []).length === 0 && <div className="text-center py-8 text-muted-foreground">No recent activity</div>}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {activeTab === "elections" && renderElections()}
            {activeTab === "candidates" && renderCandidates()}
            {activeTab === "voters" && renderVoters()}
            {activeTab === "parties" && renderParties()}

            {activeTab === "bulk" && (
              <div className="flex justify-center py-8 lg:py-12">
                <Card className="w-full max-w-lg shadow-lg border-t-4 border-t-primary">
                  <CardHeader className="text-center border-b bg-muted/20 pb-8">
                    <div className="mx-auto bg-primary/10 p-4 rounded-full w-fit mb-4 ring-8 ring-primary/5">
                      <Upload className="h-10 w-10 text-primary" />
                    </div>
                    <CardTitle className="text-2xl">Bulk Data Import</CardTitle>
                    <CardDescription className="text-base mt-1">Upload CSV files to populate the system database</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6 pt-8 px-8">
                    <div className="space-y-2">
                      <Label className="text-base">Select Data Type</Label>
                      <Select value={bulkType} onValueChange={setBulkType}>
                        <SelectTrigger className="h-12"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="provinces">Provinces</SelectItem>
                          <SelectItem value="cities">Cities</SelectItem>
                          <SelectItem value="areas">Areas</SelectItem>
                          <SelectItem value="constituencies">Constituencies</SelectItem>
                          <SelectItem value="parties">Parties</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <label className="block">
                      <div className="border-2 border-dashed border-input rounded-xl p-10 flex flex-col items-center justify-center text-center hover:bg-secondary/50 hover:border-primary/50 transition-all cursor-pointer relative group">
                        <Input type="file" accept=".csv" onChange={e => setCsvFile(e.target.files[0])} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" aria-label="Select CSV file" />
                        <div className="group-hover:scale-110 transition-transform duration-200">
                          <Upload className="h-12 w-12 text-muted-foreground mb-4 mx-auto" />
                        </div>
                        <p className="text-base font-medium">{csvFile ? <span className="text-primary font-bold">{csvFile.name}</span> : "Click to select CSV file"}</p>
                        <p className="text-sm text-muted-foreground mt-2">Supported format: .csv</p>
                      </div>
                    </label>

                    <Button onClick={handleBulkUpload} className="w-full py-6 text-lg font-semibold shadow-lg shadow-primary/20" disabled={!csvFile}>
                      Start Import
                    </Button>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminDashboard;
