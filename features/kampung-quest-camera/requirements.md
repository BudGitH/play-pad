# Feature: Camera and scenes, on phone and desktop

**Status:** IN PROGRESS
**Owner:** @BudGitH
**Ticket:** PLAY-043
**Created:** 2026-12-25
**Feature tier:** Standard

## What & why

The owner, 2026-12-25: "with the desktop itself, we should be able to have the mouse to move around to take a look at the environment"; on a phone "it basically zooms in so close that user is unable to see ... if I'm using the slide"; "the user goes into the lift, it basically stays outside ... stuck outside and then the scene just changes"; "when I try to swipe up, it basically locks me from being able to take a look at the environment"; and for train and bus: "rotate the camera so that ... they can have a scenic view", and "a button where user can click, where it will zoom out to give a scenic view of the trip itself ... and it will change the camera angles as it goes along."

## What was wrong (measured before the change)

- A scripted shot took the camera to whatever distance the wall behind it left: 0.7 to 1.5 m at a till, 0.8 m at the fare gate, 1.1 m at the lift, a face filling the picture on the slide.
- Every scripted scene ignored the finger. On foot the view could not be raised over the horizon.
- In the bus the camera stood outside the wall and looked in through dark glass.
- The lift scene faded out before the hero had entered.

## Personas and measure of success

- **Priya & kid** (phone, tablet): sees the hero whole on the slide, in the lift, at the till; can look round while something happens.
- **Maya** (phone, one hand): one tap for a view from outside, one tap back; nothing in the way of the thumb.
- **Sam** (keyboard, mouse): the mouse looks round; Escape or a menu gives the pointer back; nothing needs the mouse.

## Business rules

- The hero's head, chest and hips stay in the picture in every scene. No camera shake; with reduced motion the angles cut, they do not glide.
- The scenic view never changes the ride: bell, choice of town, skip, prayer and arrival stay as they are.
- No new permission: the pointer is taken only after a click on the scene, never on a touch screen.
- Less than 400 draw calls on the low tier, as everywhere.

## Acceptance criteria

- **AC1 Distance.** On every slide, climb and tower, in the lift, on the escalator, the boat, the bus, at a till: never a close-up, hero in the picture, phone held both ways.
- **AC2 Look round.** A finger or the mouse turns a scripted scene, up as well; the view goes back by itself after a while (after 15 s in a seat).
- **AC3 Sky.** On foot a swipe up shows the sky; walking on brings the view down.
- **AC4 Desktop mouse.** A click on the scene lets the mouse look round; Escape or any menu gives the pointer back.
- **AC5 Lift and bus.** The hero is seen walking in, the doors shut on him, and he walks out; in the bus the camera is inside the walls.
- **AC6 People** who pass between the camera and the hero are not drawn there.
- **AC7 Scenic view** on bus, train and shuttle: one button goes outside and frames the vehicle; the angle changes about every six seconds and skips one that is blocked; a drag turns it, a pinch zooms, and the film goes on; the same button goes back inside; it ends with the ride.

## Out of scope

A free camera on foot; a view from outside on rides that are already filmed from outside (boat, fast train, cable car).
