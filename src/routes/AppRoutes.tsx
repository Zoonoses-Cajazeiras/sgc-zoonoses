
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Home from "../pages/Home.tsx";
import Login from "../pages/Login.tsx";
import AdminDashboard from "../pages/AdminDashboard.tsx";
import CampaignManagement from "../pages/CampaignManagement.tsx";
import RegisterTutor from "../pages/RegisterTutor.tsx";
import VerifyEmail from "../pages/VerifyEmail.tsx";
import TutorProfile from "../pages/TutorProfile.tsx";
import RegisterAnimal from "../pages/RegisterAnimal.tsx";
import AdminTutors from "../pages/AdminTutors";
import NewSolicitation from "../pages/NewSolicitation.tsx";
import MySolicitations from "../pages/MySolicitations.tsx";
import SolicitationDetails from "../pages/SolicitationDetails.tsx";
import AdminSolicitations from "../pages/AdminSolicitations";
import ForgotPassword from "../pages/ForgotPassword.tsx";
import AnimalDetails from "../pages/AnimalDetails.tsx";
import NewOccurrence from "../pages/NewOccurrence.tsx";
import MyOccurrences from "../pages/MyOccurrences.tsx";
import AdminOccurrences from "../pages/AdminOccurrences.tsx";
import AdminAppointments from "../pages/AdminAppointments.tsx";
import MyAppointments from "../pages/MyAppointments.tsx";
import AppointmentDetails from "../pages/AppointmentDetails.tsx";
import AdminReports from "../pages/AdminReports";

export default function AppRoutes() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<Home />} />

                <Route path="/login" element={<Login />} />
                <Route path="/recuperar-senha" element={<ForgotPassword />} />
                <Route path="/cadastro" element={<RegisterTutor />} />
                <Route path="/verificar-email" element={<VerifyEmail />} />

                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/campanhas" element={<CampaignManagement />} />
                <Route path="/admin/tutores" element={<AdminTutors />} />
                <Route path="/admin/solicitacoes" element={<AdminSolicitations />} />
                <Route path="/admin/ocorrencias" element={<AdminOccurrences />} />
                <Route path="/admin/agendamentos" element={<AdminAppointments />} />
                <Route path="/admin/relatorios" element={<AdminReports />} />

                <Route path="/perfil" element={<TutorProfile />} />
                <Route path="/animais/cadastrar" element={<RegisterAnimal />} />
                <Route path="/animais/editar/:id" element={<RegisterAnimal />} />
                <Route path="/animais/:id" element={<AnimalDetails />} />

                <Route path="/solicitacoes/nova" element={<NewSolicitation />} />
                <Route path="/solicitacoes/minhas" element={<MySolicitations />} />
                <Route path="/solicitacoes/:id" element={<SolicitationDetails />} />

                <Route path="/ocorrencias/nova" element={<NewOccurrence />} />
                <Route path="/ocorrencias/minhas" element={<MyOccurrences />} />

                <Route path="/agendamentos/meus" element={<MyAppointments />} />
                <Route path="/agendamentos/meus/:id" element={<AppointmentDetails />} />
            </Routes>
        </BrowserRouter>
    );
}
