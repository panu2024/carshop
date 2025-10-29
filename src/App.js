

import React, { useMemo, useRef, useState } from "react";
import { AgGridReact } from "ag-grid-react";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-alpine.css";
import {
  AppBar,
  Box,
  Button,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField,
  Toolbar,
  Typography,
} from "@mui/material";
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import RefreshIcon from "@mui/icons-material/Refresh";
import axios from "axios";
import { ModuleRegistry, AllCommunityModule } from "ag-grid-community";

ModuleRegistry.registerModules([AllCommunityModule]);

const BASE_URL = "https://car-rest-service-carshop.2.rahtiapp.fi";
const api = axios.create({ baseURL: BASE_URL });

const withId = (car) => {
  if (car.id) return car;
  const href = car?._links?.self?.href || "";
  const id = href.split("/").filter(Boolean).pop();
  return { ...car, id };
};

async function fetchCars() {
  const { data } = await api.get("/cars");
  const cars = data?._embedded?.cars?.map(withId) || [];
  return cars;
}

async function createCar(newCar) {
  const payload = {
    ...newCar,
    modelYear: Number(newCar.modelYear),
    price: Number(newCar.price),
  };
  await api.post("/cars", payload, {
    headers: { "Content-Type": "application/json" },
  });
}

async function updateCar(id, car) {
  const payload = {
    ...car,
    modelYear: Number(car.modelYear),
    price: Number(car.price),
  };
  await api.put(`/cars/${id}`, payload, {
    headers: { "Content-Type": "application/json" },
  });
}

async function deleteCar(id) {
  await api.delete(`/cars/${id}`);
}

function CarDialog({ open, onClose, onSave, initial }) {
  const [form, setForm] = useState(
    initial ?? {
      brand: "",
      model: "",
      color: "",
      fuel: "",
      modelYear: "",
      price: "",
    }
  );

  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  };

  const validate = () => {
    const e = {};
    if (!form.brand) e.brand = "Pakollinen";
    if (!form.model) e.model = "Pakollinen";
    if (!form.color) e.color = "Pakollinen";
    if (!form.fuel) e.fuel = "Pakollinen";
    if (!form.modelYear || isNaN(Number(form.modelYear)))
      e.modelYear = "Vuosimalli (numero)";
    if (!form.price || isNaN(Number(form.price))) e.price = "Hinta (numero)";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;
    onSave({
      brand: form.brand.trim(),
      model: form.model.trim(),
      color: form.color.trim(),
      fuel: form.fuel.trim(),
      modelYear: Number(form.modelYear),
      price: Number(form.price),
    });
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{initial ? "Muokkaa autoa" : "Lisää auto"}</DialogTitle>
      <DialogContent sx={{ pt: 2 }}>
        <Stack spacing={2} mt={1}>
          <TextField
            label="Merkki"
            name="brand"
            value={form.brand}
            onChange={handleChange}
            error={!!errors.brand}
            helperText={errors.brand}
            fullWidth
          />
          <TextField
            label="Malli"
            name="model"
            value={form.model}
            onChange={handleChange}
            error={!!errors.model}
            helperText={errors.model}
            fullWidth
          />
          <TextField
            label="Väri"
            name="color"
            value={form.color}
            onChange={handleChange}
            error={!!errors.color}
            helperText={errors.color}
            fullWidth
          />
          <TextField
            label="Polttoaine"
            name="fuel"
            value={form.fuel}
            onChange={handleChange}
            error={!!errors.fuel}
            helperText={errors.fuel}
            fullWidth
          />
          <TextField
            label="Vuosimalli"
            name="modelYear"
            value={form.modelYear}
            onChange={handleChange}
            error={!!errors.modelYear}
            helperText={errors.modelYear}
            fullWidth
          />
          <TextField
            label="Hinta €"
            name="price"
            value={form.price}
            onChange={handleChange}
            error={!!errors.price}
            helperText={errors.price}
            fullWidth
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Peruuta</Button>
        <Button variant="contained" onClick={handleSave}>
          Tallenna
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function CarsPage() {
  const queryClient = useQueryClient();
  const { data: cars = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["cars"],
    queryFn: fetchCars,
  });

  const createMutation = useMutation({
    mutationFn: createCar,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cars"] }),
    onError: (err) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Tuntematon virhe lisäyksessä";
      alert("Lisäys epäonnistui: " + msg);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, car }) => updateCar(id, car),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cars"] }),
    onError: (err) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Tuntematon virhe muokkauksessa";
      alert("Muokkaus epäonnistui: " + msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteCar(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cars"] }),
    onError: (err) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Tuntematon virhe poistossa";
      alert("Poisto epäonnistui: " + msg);
    },
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRow, setEditRow] = useState(null);
  const [quickFilter, setQuickFilter] = useState("");

  const gridRef = useRef();

  const openAdd = () => {
    setEditRow(null);
    setDialogOpen(true);
  };
  const openEdit = (row) => {
    setEditRow(row);
    setDialogOpen(true);
  };

  const handleSave = async (car) => {
    try {
      if (editRow) {
        await updateMutation.mutateAsync({ id: editRow.id, car });
      } else {
        await createMutation.mutateAsync(car);
      }
      setDialogOpen(false);
    } catch (err) {
      const msg =
        err?.response?.data?.message || err?.message || "Tallennus epäonnistui";
      alert(msg);
    }
  };

  const columnDefs = useMemo(
    () => [
      { headerName: "Merkki", field: "brand", sortable: true, filter: true },
      { headerName: "Malli", field: "model", sortable: true, filter: true },
      { headerName: "Väri", field: "color", sortable: true, filter: true },
      { headerName: "Polttoaine", field: "fuel", sortable: true, filter: true },
      {
        headerName: "Vuosimalli",
        field: "modelYear",
        sortable: true,
        filter: "agNumberColumnFilter",
        maxWidth: 130,
      },
      {
        headerName: "Hinta €",
        field: "price",
        sortable: true,
        filter: "agNumberColumnFilter",
        valueFormatter: (p) =>
          p.value != null
            ? new Intl.NumberFormat("fi-FI").format(p.value)
            : "",
      },
      {
        headerName: "",
        field: "actions",
        pinned: "right",
        maxWidth: 120,
        cellRenderer: (params) => (
          <Stack direction="row" spacing={1}>
            <IconButton
              size="small"
              aria-label="muokkaa"
              onClick={() => openEdit(params.data)}
            >
              <EditIcon fontSize="inherit" />
            </IconButton>
            <IconButton
              size="small"
              aria-label="poista"
              onClick={() => {
                const ok = window.confirm(
                  `Poistetaanko ${params.data.brand} ${params.data.model}?`
                );
                if (ok) deleteMutation.mutate(params.data.id);
              }}
            >
              <DeleteIcon fontSize="inherit" />
            </IconButton>
          </Stack>
        ),
      },
    ],
    [deleteMutation, openEdit]
  );

  return (
    <Container maxWidth="lg" sx={{ py: 3 }}>
      <Stack spacing={2}>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Typography variant="h5">Autolista</Typography>
          <Stack direction="row" spacing={1}>
            <TextField
              size="small"
              placeholder="Haku..."
              value={quickFilter}
              onChange={(e) => setQuickFilter(e.target.value)}
            />
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={() => refetch()}
            >
              Päivitä
            </Button>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={openAdd}
            >
              Lisää auto
            </Button>
          </Stack>
        </Stack>

        <div className="ag-theme-alpine" style={{ height: 520, width: "100%" }}>
          <AgGridReact
            ref={gridRef}
            rowData={cars}
            columnDefs={columnDefs}
            pagination
            paginationPageSize={10}
            domLayout="autoHeight"
            animateRows
            quickFilterText={quickFilter}
          />
        </div>

        {isLoading && <Typography>Ladataan...</Typography>}
        {isError && <Typography color="error">Virhe ladattaessa dataa</Typography>}
      </Stack>

      <CarDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSave={handleSave}
        initial={editRow}
      />
    </Container>
  );
}

function AppShell() {
  return (
    <Box sx={{ flexGrow: 1 }}>
      <AppBar position="static">
        <Toolbar>
          <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
            Carshop
          </Typography>
        </Toolbar>
      </AppBar>
      <CarsPage />
    </Box>
  );
}

const queryClient = new QueryClient();

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppShell />
    </QueryClientProvider>
  );
}
//Projektissa on hyödynnetty ChatGPT-avustajaa erityisesti AG Grid ja API-toteutusten tukena.
//Kaikki lopulliset ratkaisut on itse testattuja ja hyväksyttyjä.