import { Outlet } from "react-router-dom";
import Navbar from "../components/Navbar";
import "./AdminLayout.css";

function AdminLayout() {
  return (
    <div className="admin-wrapper">
      <Navbar />
      <main className="admin-content">
        <Outlet />
      </main>
    </div>
  );
}

export default AdminLayout;
