import React from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import { Link } from "react-router-dom";
import "./PatientActions.css";

const cards = [
  {
    title: "Fill Your Data",
    description: "Fill your health details for disease prediction.",
    image: "https://cdn-icons-png.flaticon.com/512/2921/2921222.png",
    color: "#E3F2FD",
    path: "/form",
  },
  {
    title: "Our Departments",
    description: "Explore different health departments and services.",
    image: "https://cdn-icons-png.flaticon.com/512/942/942748.png",
    color: "#E8F5E9",
    path: "/department",
  },
  {
    title: "Use Our Chatbot",
    description: "Talk with our AI assistant for quick health advice.",
    image: "https://cdn-icons-png.flaticon.com/512/4712/4712100.png",
    color: "#FFF3E0",
    path: "/chatbot",
  },
  {
    title: "Health History",
    description: "Review your saved assessments, appointments, and care updates.",
    image: "https://cdn-icons-png.flaticon.com/512/3209/3209265.png",
    color: "#F3E8FF",
    path: "/health-history",
  },
];

function Departments() {
  return (
    <section className="home-health-section">
      <div className="container">
        <h2 className="home-health-section__heading">Check Your Health</h2>
        <div className="row justify-content-center g-4 home-health-section__cards">
          {cards.map((card) => (
            <div className="col-12 col-sm-6 col-lg-3" key={card.title}>
              <Link className="home-health-card" to={card.path} style={{ backgroundColor: card.color }}>
                <img src={card.image} alt="" loading="lazy" />
                <h3>{card.title}</h3>
                <p>{card.description}</p>
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default Departments;
