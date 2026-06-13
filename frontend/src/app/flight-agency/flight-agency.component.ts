import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../api.service';

@Component({
  selector: 'app-flight-agency',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './flight-agency.component.html',
  styleUrls: ['./flight-agency.component.css']
})
export class FlightAgencyComponent implements OnInit {

  flight = {
    destination: '',
    origin: '',
    departure_date: '',
    return_date: '',
    passengers: 1
  };

  reservas: any[] = [];

  successMessage = '';
  errorMessage = '';

  constructor(
    private api: ApiService,
    private router: Router
  ) {}

  ngOnInit(): void {
    const token = localStorage.getItem('token');

    if (!token) {
      this.router.navigate(['/login']);
      return;
    }

    this.loadFlights();
  }

  loadFlights() {
    const token = localStorage.getItem('token');

    if (!token) return;

    this.api.getFlights(token).subscribe({
      next: (data) => {
        this.reservas = data;
      },
      error: (err) => {
        console.error(err);
      }
    });
  }

  logout() {
    localStorage.removeItem('token');
    this.router.navigate(['/login']);
  }
  // registra los datos de la reserva 
  bookFlight() {
    const token = localStorage.getItem('token');

    if (!token) return;

    this.api.saveFlight(this.flight, token).subscribe({
      next: (res) => {
        this.successMessage = '¡Reserva de vuelo guardada con éxito!';
        this.errorMessage = '';

        this.flight = {
          destination: '',
          origin: '',
          departure_date: '',
          return_date: '',
          passengers: 1
        };

        this.loadFlights();
      },
      error: (err) => {
        this.errorMessage = err.error?.error || 'Error al guardar el vuelo';
      }
    });
  }
}