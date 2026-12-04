// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract MovieTicketBooking {
    struct Show {
        string movieName;
        address organizer;
        uint256 ticketPrice;
        uint256 totalSeats;
        uint256 fundsCollected;
        mapping(uint256 => address) seatOwner;
        bool exists;
    }

    uint256 public nextShowId;
    mapping(uint256 => Show) private shows;

    event ShowCreated(uint256 indexed showId, string movieName, address indexed organizer, uint256 ticketPrice, uint256 totalSeats);
    event TicketBooked(uint256 indexed showId, uint256 indexed seatNumber, address indexed buyer);
    event TicketCancelled(uint256 indexed showId, uint256 indexed seatNumber, address indexed owner);
    event FundsWithdrawn(uint256 indexed showId, address indexed organizer, uint256 amount);
    event ShowRemoved(uint256 indexed showId, address indexed organizer);

    function createShow(
        string calldata _movieName,
        uint256 _ticketPrice,
        uint256 _totalSeats
    ) external returns (uint256 showId) {
        require(bytes(_movieName).length > 0, "Movie name required");
        require(_totalSeats > 0 && _totalSeats <= 100, "Seats must be 1-100");

        showId = nextShowId++;
        Show storage s = shows[showId];
        s.movieName = _movieName;
        s.organizer = msg.sender;
        s.ticketPrice = _ticketPrice;
        s.totalSeats = _totalSeats;
        s.exists = true;

        emit ShowCreated(showId, _movieName, msg.sender, _ticketPrice, _totalSeats);
    }

    function bookSeat(uint256 _showId, uint256 _seatNumber) external payable {
        Show storage s = shows[_showId];
        require(s.exists, "Show does not exist");
        require(_seatNumber < s.totalSeats, "Invalid seat");
        require(s.seatOwner[_seatNumber] == address(0), "Seat already booked");
        require(msg.value == s.ticketPrice, "Send exact ticket price");

        s.seatOwner[_seatNumber] = msg.sender;
        s.fundsCollected += msg.value;

        emit TicketBooked(_showId, _seatNumber, msg.sender);
    }

    function cancelTicket(uint256 _showId, uint256 _seatNumber) external {
        Show storage s = shows[_showId];
        require(s.exists, "Show does not exist");
        require(s.seatOwner[_seatNumber] == msg.sender, "Not your ticket");
        require(s.fundsCollected >= s.ticketPrice, "Insufficient escrow");

        s.seatOwner[_seatNumber] = address(0);
        s.fundsCollected -= s.ticketPrice;

        (bool success, ) = payable(msg.sender).call{value: s.ticketPrice}("");
        require(success, "Refund failed");

        emit TicketCancelled(_showId, _seatNumber, msg.sender);
    }

    function withdrawFunds(uint256 _showId) external {
        Show storage s = shows[_showId];
        require(s.exists, "Show does not exist");
        require(msg.sender == s.organizer, "Only organizer");

        uint256 amount = s.fundsCollected;
        require(amount > 0, "No funds");
        s.fundsCollected = 0;

        (bool success, ) = payable(msg.sender).call{value: amount}("");
        require(success, "Withdraw failed");

        emit FundsWithdrawn(_showId, msg.sender, amount);
    }

    function removeShow(uint256 _showId) external {
        Show storage s = shows[_showId];
        require(s.exists, "Show does not exist");
        require(msg.sender == s.organizer, "Only organizer");
        require(s.fundsCollected == 0, "Withdraw or refund active bookings first");

        s.exists = false;
        emit ShowRemoved(_showId, msg.sender);
    }

    function showExists(uint256 _showId) external view returns (bool) {
        return shows[_showId].exists;
    }

    function getShowDetails(uint256 _showId)
        external
        view
        returns (string memory movieName, address organizer, uint256 ticketPrice, uint256 totalSeats)
    {
        Show storage s = shows[_showId];
        require(s.exists, "Show does not exist");
        return (s.movieName, s.organizer, s.ticketPrice, s.totalSeats);
    }

    function getSeatStatus(uint256 _showId, uint256 _seatNumber)
        external
        view
        returns (bool isBooked, address owner)
    {
        Show storage s = shows[_showId];
        require(s.exists, "Show does not exist");
        require(_seatNumber < s.totalSeats, "Invalid seat");

        owner = s.seatOwner[_seatNumber];
        isBooked = (owner != address(0));
    }
}
